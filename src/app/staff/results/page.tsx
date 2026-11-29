import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { FlashNotice } from "@/components/board/flash-notice";
import { FeltPage, FormError } from "@/components/felt";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { createUserClient } from "@/lib/supabase/server";
import { getStaffQueue } from "@/server/ladder/queries";
import { toQueueRows, type QueueRow } from "@/server/ladder/queue";
import { staffPageGuard } from "../guard";
import { QueueList } from "./queue-list";

export const metadata: Metadata = { title: "Results · Staff · Hove Park Tavern Ladder" };
// Reads the session/DB per request (sometimes inside try/catch): never prerender.
export const dynamic = "force-dynamic";

const NOTICES: Record<string, string> = {
  result_entered: "Result entered. The ladder has been updated.",
  result_confirmed: "Result confirmed. The ladder has been updated.",
  result_voided: "Result voided. Nobody moved.",
};

export default async function StaffResultsPage({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string | string[] }>;
}) {
  await staffPageGuard("/staff/results");
  const { notice: raw } = await searchParams;
  const key = Array.isArray(raw) ? raw[0] : raw;
  const notice = key && Object.hasOwn(NOTICES, key) ? NOTICES[key] : null;

  let rows: QueueRow[] | null = null;
  try {
    rows = toQueueRows(await getStaffQueue(await createUserClient()), new Date());
  } catch (e) {
    console.error("[staff] couldn't load the results queue", e);
  }

  return (
    <FeltPage title="Results" width="md">
      {notice && <FlashNotice message={notice} />}
      <Button asChild size="lg" className="mb-6">
        <Link href="/staff/results/new">
          <Plus aria-hidden />
          Enter a result
        </Link>
      </Button>
      <h2 className="mb-2 flex items-center gap-2 font-display text-xl font-bold tracking-wide text-brass">
        Waiting or disputed
        {rows && rows.length > 0 && (
          <Badge variant="secondary" className="font-sans">
            {rows.length}
          </Badge>
        )}
      </h2>
      {rows ? (
        <QueueList rows={rows} />
      ) : (
        <FormError>Couldn&apos;t load the queue. Try again in a moment.</FormError>
      )}
    </FeltPage>
  );
}
