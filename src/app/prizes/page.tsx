import type { Metadata } from "next";
import { requireSignedIn } from "@/app/join/signed-in";
import { Flame, TrendingUp, Trophy, type LucideIcon } from "lucide-react";
import { FeltPage, FormError } from "@/components/felt";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Empty, EmptyDescription } from "@/components/ui/empty";
import { createUserClient } from "@/lib/supabase/server";
import { formatPlayedOn } from "@/server/ladder/matches";
import {
  baselineRange,
  computeStandings,
  cycleWindow,
  matchesInWindow,
  pickBaseline,
  type CycleWindow,
  type PrizeEntry,
  type Standings,
} from "@/server/ladder/prizes";
import {
  getBoardRows,
  getCurrentPrizeCycle,
  getSettledMatchesSince,
  getSnapshots,
} from "@/server/ladder/queries";
import { addCalendarDays } from "@/server/ladder/challenge-rules";
import { londonDate } from "@/server/ladder/report";

export const metadata: Metadata = { title: "Prizes · Hove Park Tavern Ladder" };
export const dynamic = "force-dynamic";

const CATEGORIES: {
  key: keyof Standings;
  title: string;
  blurb: string;
  empty: string;
  Icon: LucideIcon;
}[] = [
  {
    key: "top",
    Icon: Trophy,
    title: "Top of the ladder",
    blurb: "Whoever sits at number one when the prize cycle ends.",
    empty: "Nobody on the board yet.",
  },
  {
    key: "mostImproved",
    Icon: TrendingUp,
    title: "Most improved",
    blurb: "Biggest climb up the board this prize cycle.",
    empty: "No climbs yet this cycle (or no starting positions recorded).",
  },
  {
    key: "heroicFail",
    Icon: Flame,
    title: "Heroic fail",
    blurb: "Most games played and lost. Keep turning up.",
    empty: "No losses yet this cycle.",
  },
];

/** "1 Nov 2026" for a YYYY-MM-DD date. */
const day = (d: string) => formatPlayedOn(`${d}T12:00:00Z`);

function Category({
  title,
  blurb,
  entries,
  empty,
  Icon,
  provisional,
}: {
  title: string;
  blurb: string;
  entries: PrizeEntry[];
  empty: string;
  Icon: LucideIcon;
  provisional: boolean;
}) {
  const [leader, ...rest] = entries;
  return (
    <Card className="gap-3 border border-brass/40 bg-felt-dark/70 px-4 ring-0">
      <div className="flex items-start gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brass/15 text-brass">
          <Icon aria-hidden className="size-6" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="flex flex-wrap items-center gap-2 font-display text-xl font-bold tracking-wide text-brass">
            {title}
            {provisional && (
              <Badge variant="outline" className="border-brass/50 font-sans text-brass">
                Provisional
              </Badge>
            )}
          </h2>
          <p className="text-sm text-muted-foreground">{blurb}</p>
        </div>
      </div>
      {!leader ? (
        <Empty className="border border-dashed border-brass/30 p-4">
          <EmptyDescription className="text-cream/80">{empty}</EmptyDescription>
        </Empty>
      ) : (
        <>
          <div className="rounded-lg bg-brass/15 px-3 py-2">
            <p className="text-xs font-semibold tracking-wide text-brass uppercase">Leading</p>
            <p className="font-display text-3xl leading-tight font-bold break-words">
              {leader.name}
            </p>
            <p className="text-sm text-muted-foreground">{leader.detail}</p>
          </div>
          {rest.length > 0 && (
            <ol start={2} className="space-y-1">
              {rest.map((e, i) => (
                <li key={e.playerId} className="flex gap-2 px-1 text-sm">
                  <span className="w-5 text-right font-display font-bold text-brass tabular-nums">
                    {i + 2}
                  </span>
                  <span>
                    {e.name} <span className="text-xs text-muted-foreground">· {e.detail}</span>
                  </span>
                </li>
              ))}
            </ol>
          )}
        </>
      )}
    </Card>
  );
}

export default async function PrizesPage() {
  await requireSignedIn("/prizes");
  const today = londonDate(new Date());
  let window: CycleWindow | null = null;
  let standings: Standings | null = null;
  try {
    const db = await createUserClient();
    window = cycleWindow(await getCurrentPrizeCycle(db, today), today);
    const range = baselineRange(window.startsOn);
    const [rows, snapshots, matches] = await Promise.all([
      getBoardRows(db),
      getSnapshots(db, range),
      // A day early so London-date filtering sees matches just after midnight.
      getSettledMatchesSince(db, `${addCalendarDays(window.startsOn, -1)}T00:00:00Z`),
    ]);
    standings = computeStandings(
      rows,
      pickBaseline(snapshots, range),
      matchesInWindow(matches, window),
    );
  } catch (e) {
    console.error("[prizes] couldn't load standings", e);
  }

  return (
    <FeltPage title="Prizes" intro="Current standings. These change as results come in." width="lg">
      {window && (
        <p className="mb-4 text-sm text-muted-foreground">
          Prize cycle: {day(window.startsOn)}
          {window.endsOn ? ` to ${day(addCalendarDays(window.endsOn, -1))}` : " onwards"}
        </p>
      )}
      {window?.provisional && (
        <Alert role="note" className="mb-4 border-brass/60 bg-brass/15 text-cream">
          <AlertDescription className="text-cream">
            <p>
              <strong className="text-brass">Provisional.</strong> The prize cycle length isn&apos;t
              confirmed yet, so these dates and standings are placeholders.
            </p>
          </AlertDescription>
        </Alert>
      )}
      <p className="mb-4 text-xs text-muted-foreground">
        Most improved compares with each player&apos;s position just before the cycle started, so a
        player reactivated mid-cycle has no starting position and can&apos;t win it this cycle.
      </p>
      {standings ? (
        <div className="grid gap-4">
          {CATEGORIES.map((c) => (
            <Category
              key={c.key}
              title={c.title}
              blurb={c.blurb}
              empty={c.empty}
              entries={standings[c.key]}
              Icon={c.Icon}
              provisional={!!window?.provisional}
            />
          ))}
        </div>
      ) : (
        <FormError>Couldn&apos;t load prize standings. Try again in a moment.</FormError>
      )}
    </FeltPage>
  );
}
