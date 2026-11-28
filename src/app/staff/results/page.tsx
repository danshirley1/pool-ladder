import type { Metadata } from "next";
import Link from "next/link";
import { FeltPage, FormError } from "@/components/felt";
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
    <FeltPage title="Results" width="max-w-xl">
      {notice && (
        <p
          role="status"
          className="mb-4 rounded-md border border-brass/60 bg-brass/15 px-3 py-2 text-sm font-medium"
        >
          {notice}
        </p>
      )}
      <Link
        href="/staff/results/new"
        className="mb-6 inline-block rounded-md bg-brass px-4 py-2 font-semibold text-felt-dark hover:bg-brass-dark"
      >
        Enter a result
      </Link>
      <h2 className="mb-2 text-lg font-semibold text-brass">
        Waiting or disputed{" "}
        {rows && rows.length > 0 && <span className="text-sm text-cream/70">({rows.length})</span>}
      </h2>
      {rows ? (
        <QueueList rows={rows} />
      ) : (
        <FormError>Couldn&apos;t load the queue. Try again in a moment.</FormError>
      )}
    </FeltPage>
  );
}
