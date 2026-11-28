import type { Metadata } from "next";
import { FeltPage, FormError } from "@/components/felt";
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

const CATEGORIES: { key: keyof Standings; title: string; blurb: string; empty: string }[] = [
  {
    key: "top",
    title: "Top of the ladder",
    blurb: "Whoever sits at number one when the prize cycle ends.",
    empty: "Nobody on the board yet.",
  },
  {
    key: "mostImproved",
    title: "Most improved",
    blurb: "Biggest climb up the board this prize cycle.",
    empty: "No climbs yet this cycle (or no starting positions recorded).",
  },
  {
    key: "heroicFail",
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
}: {
  title: string;
  blurb: string;
  entries: PrizeEntry[];
  empty: string;
}) {
  const [leader, ...rest] = entries;
  return (
    <section className="rounded-md border border-brass/40 bg-felt-dark/50 p-4">
      <h2 className="text-lg font-semibold text-brass">{title}</h2>
      <p className="mb-3 text-sm text-cream/70">{blurb}</p>
      {!leader ? (
        <p className="text-sm text-cream/60">{empty}</p>
      ) : (
        <ol className="space-y-1">
          <li className="rounded bg-brass/20 px-2 py-1">
            <span className="font-bold text-brass">Leading:</span>{" "}
            <span className="font-semibold">{leader.name}</span>
            <span className="block text-xs text-cream/70">{leader.detail}</span>
          </li>
          {rest.map((e, i) => (
            <li key={e.playerId} className="px-2 py-1 text-sm">
              {i + 2}. {e.name} <span className="text-xs text-cream/60">· {e.detail}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

export default async function PrizesPage() {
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
    <FeltPage
      title="Prizes"
      intro="Current standings. These change as results come in."
      width="max-w-2xl"
    >
      {window && (
        <p className="mb-4 text-sm text-cream/80">
          Prize cycle: {day(window.startsOn)}
          {window.endsOn ? ` to ${day(addCalendarDays(window.endsOn, -1))}` : " onwards"}
        </p>
      )}
      {window?.provisional && (
        <p
          role="note"
          className="mb-4 rounded-md border border-brass/60 bg-brass/15 px-3 py-2 text-sm"
        >
          <strong className="text-brass">Provisional.</strong> The prize cycle length isn&apos;t
          confirmed yet, so these dates and standings are placeholders.
        </p>
      )}
      <p className="mb-4 text-xs text-cream/60">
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
            />
          ))}
        </div>
      ) : (
        <FormError>Couldn&apos;t load prize standings. Try again in a moment.</FormError>
      )}
    </FeltPage>
  );
}
