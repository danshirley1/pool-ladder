import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { FlashNotice } from "@/components/board/flash-notice";
import { FormError } from "@/components/felt";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Empty, EmptyDescription } from "@/components/ui/empty";
import { inviteWindowText, parseTable } from "@/lib/ladder/play-invite";
import { createUserClient } from "@/lib/supabase/server";
import { playablePartners } from "@/server/ladder/play-rules";
import { getBoardRows } from "@/server/ladder/queries";
import { currentUserAndPlayer } from "../join/current";
import { initials } from "./initials";
import { PartnerPicker } from "./partner-picker";
import { PlayScreen } from "./shared";

export const metadata: Metadata = { title: "Play · Hove Park Tavern Ladder" };
export const dynamic = "force-dynamic";

const NOTICES: Record<string, string> = {
  cancelled: "Invite cancelled.",
  declined: "You declined the game.",
};

export default async function PlayPage({
  searchParams,
}: {
  searchParams: Promise<{ table?: string | string[]; notice?: string | string[] }>;
}) {
  const params = await searchParams;
  const table = parseTable(params.table);
  const self = table ? `/play?table=${encodeURIComponent(table)}` : "/play";

  const { user, playerId } = await currentUserAndPlayer();
  if (!user) redirect(`/login?next=${encodeURIComponent(self)}`);
  if (!playerId) redirect(`/join?next=${encodeURIComponent(self)}`);

  const noticeKey = Array.isArray(params.notice) ? params.notice[0] : params.notice;
  const notice = noticeKey && Object.hasOwn(NOTICES, noticeKey) ? NOTICES[noticeKey] : null;

  let lists: ReturnType<typeof playablePartners> | null = null;
  let me: { name: string; position: number } | null = null;
  try {
    const rows = await getBoardRows(await createUserClient());
    lists = playablePartners(rows, playerId);
    const mine = rows.find((r) => r.playerId === playerId);
    if (mine) me = { name: mine.displayName, position: mine.position };
  } catch (e) {
    console.error("[play] couldn't load partners", e);
  }

  return (
    <PlayScreen title="Who are you playing?" table={table}>
      {notice && <FlashNotice message={notice} />}
      {me && (
        <div className="flex items-center gap-3 rounded-xl border border-brass/30 bg-felt-dark/60 p-3">
          <Avatar size="lg" className="size-11">
            <AvatarFallback className="bg-brass font-display text-base font-bold text-felt-dark">
              {initials(me.name)}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <p className="text-xs tracking-wide text-muted-foreground uppercase">Playing as</p>
            <p className="truncate font-semibold">
              {me.name} <span className="font-display text-brass tabular-nums">#{me.position}</span>
            </p>
          </div>
        </div>
      )}
      <p className="text-cream/85">
        Pick your opponent. You&apos;ll get a QR code to show them; they scan it and confirm within{" "}
        {inviteWindowText()}.
      </p>
      {!lists ? (
        <FormError>Couldn&apos;t load players. Try again in a moment.</FormError>
      ) : (
        <>
          {lists.partners.length === 0 ? (
            <Empty className="border border-brass/30 bg-felt-dark/40 p-5">
              <EmptyDescription className="text-cream/80">
                Nobody near you on the ladder can play right now.
              </EmptyDescription>
            </Empty>
          ) : (
            <PartnerPicker
              table={table}
              partners={lists.partners.map((p) => ({
                playerId: p.playerId,
                name: p.displayName,
                position: p.position,
              }))}
            />
          )}
          {lists.alreadySet.length > 0 && (
            <section aria-labelledby="already" className="flex flex-col gap-2">
              <h2 id="already" className="font-display text-xl font-bold tracking-wide text-brass">
                Already set up — report the result
              </h2>
              <ul className="flex flex-col gap-2">
                {lists.alreadySet.map((p) => (
                  <li key={p.playerId}>
                    <Link
                      href={`/report?opponent=${encodeURIComponent(p.playerId)}`}
                      className="flex min-h-14 items-center gap-4 rounded-xl border border-cream/20 bg-felt-dark/40 px-4 hover:bg-felt-light/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                    >
                      <span className="w-12 text-right font-display text-lg font-bold text-brass tabular-nums">
                        #{p.position}
                      </span>
                      <span className="flex-1 font-semibold">{p.displayName}</span>
                      <span className="text-sm text-brass">Report</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
      <p className="text-sm text-muted-foreground">Playing someone without a login? Ask staff.</p>
    </PlayScreen>
  );
}
