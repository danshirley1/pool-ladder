import { Board } from "@/components/board/board";
import { loadBoard } from "@/components/board/load-board";
import type { BoardResponse } from "@/components/board/view-model";
import { ladderErrorMessage } from "@/server/ladder/errors";

export const dynamic = "force-dynamic";

const NOTICES: Record<string, string> = {
  joined: "You're on the ladder",
  already_on_ladder: "You're already on the ladder",
  result_reported: "Result sent. Your opponent has 7 days to confirm it.",
};

export default async function BoardPage({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string | string[] }>;
}) {
  const { notice: rawNotice } = await searchParams;
  const noticeKey = Array.isArray(rawNotice) ? rawNotice[0] : rawNotice;
  const notice = noticeKey && Object.hasOwn(NOTICES, noticeKey) ? NOTICES[noticeKey] : null;

  let initial: BoardResponse | null = null;
  let loadError: string | null = null;
  try {
    initial = await loadBoard();
  } catch (e) {
    loadError = ladderErrorMessage(e);
  }
  const loadedAt = Date.now();

  return (
    <div className="felt min-h-screen bg-felt text-cream">
      <main className="mx-auto max-w-xl px-4 py-6">
        {notice && (
          <p
            role="status"
            className="mb-4 rounded-md border border-brass/60 bg-brass/15 px-3 py-2 text-sm font-medium text-cream"
          >
            {notice}
          </p>
        )}
        <h1 className="mb-4 text-2xl font-bold text-brass">Hove Park Tavern ladder</h1>
        {initial ? (
          <Board initial={initial} loadedAt={loadedAt} />
        ) : (
          <p role="alert" className="text-amber-300">
            Could not load the board: {loadError}
          </p>
        )}
      </main>
    </div>
  );
}
