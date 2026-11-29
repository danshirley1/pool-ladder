import { requireSignedIn } from "@/app/join/signed-in";
import { Board } from "@/components/board/board";
import { FlashNotice } from "@/components/board/flash-notice";
import { loadBoard } from "@/components/board/load-board";
import type { BoardResponse } from "@/components/board/view-model";
import { FormError, PageContainer, PageHeader } from "@/components/felt";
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
  await requireSignedIn(
    typeof rawNotice === "string" ? `/board?notice=${encodeURIComponent(rawNotice)}` : "/board",
  );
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
    <PageContainer width="md">
      {notice && <FlashNotice message={notice} />}
      <PageHeader title="Hove Park Tavern ladder" />
      {initial ? (
        <Board initial={initial} loadedAt={loadedAt} />
      ) : (
        <FormError>Could not load the board: {loadError}</FormError>
      )}
    </PageContainer>
  );
}
