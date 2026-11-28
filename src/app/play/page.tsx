import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { FormError } from "@/components/felt";
import { inviteWindowText, parseTable } from "@/lib/ladder/play-invite";
import { createUserClient } from "@/lib/supabase/server";
import { playablePartners } from "@/server/ladder/play-rules";
import { getBoardRows } from "@/server/ladder/queries";
import { currentUserAndPlayer } from "../join/current";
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
  try {
    lists = playablePartners(await getBoardRows(await createUserClient()), playerId);
  } catch (e) {
    console.error("[play] couldn't load partners", e);
  }

  return (
    <PlayScreen title="Who are you playing?" table={table}>
      {notice && (
        <p role="status" className="rounded-xl border border-brass/60 bg-brass/15 px-4 py-3">
          {notice}
        </p>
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
            <p className="rounded-xl border border-cream/20 p-4 text-cream/80">
              Nobody near you on the ladder can play right now.
            </p>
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
              <h2 id="already" className="text-lg font-semibold text-brass">
                Already set up — report the result
              </h2>
              <ul className="flex flex-col gap-2">
                {lists.alreadySet.map((p) => (
                  <li key={p.playerId}>
                    <Link
                      href={`/report?opponent=${encodeURIComponent(p.playerId)}`}
                      className="flex min-h-14 items-center gap-4 rounded-xl border border-cream/20 px-4 hover:bg-felt-light focus-visible:outline-4 focus-visible:outline-cream"
                    >
                      <span className="w-12 text-right font-bold text-brass tabular-nums">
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
      <p className="text-sm text-cream/60">Playing someone without a login? Ask staff.</p>
    </PlayScreen>
  );
}
