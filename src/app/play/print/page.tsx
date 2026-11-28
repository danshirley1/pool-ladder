import type { Metadata } from "next";
import { QrCode } from "@/components/qr-code";
import { siteCopy } from "@/lib/content/site";
import { inviteWindowText } from "@/lib/ladder/play-invite";
import { linkOrigin } from "../origin";

export const metadata: Metadata = { title: "Scan to play · Print · Hove Park Tavern Ladder" };
export const dynamic = "force-dynamic";

/** `?tables=N` (1–12): one card per table, each with its own ?table=<n> code. */
function tableCount(raw: string | string[] | undefined): number {
  const n = Number(Array.isArray(raw) ? raw[0] : raw);
  return Number.isInteger(n) && n >= 1 && n <= 12 ? n : 1;
}

export default async function PlayPrintPage({
  searchParams,
}: {
  searchParams: Promise<{ tables?: string | string[] }>;
}) {
  const count = tableCount((await searchParams).tables);
  const origin = await linkOrigin();
  const copy = siteCopy();
  const cards = Array.from({ length: count }, (_, i) =>
    count === 1
      ? { table: null, url: `${origin}/play` }
      : { table: String(i + 1), url: `${origin}/play?table=${i + 1}` },
  );

  return (
    <div className="fixed inset-0 z-50 overflow-auto bg-white text-black print:static">
      <style>{`@media print { @page { margin: 12mm } header, nav { display: none !important } .card { break-inside: avoid; page-break-inside: avoid } }`}</style>
      <p className="p-4 text-sm text-neutral-600 print:hidden">
        Print this page (Ctrl/Cmd+P). Add <code>?tables=4</code> to the address for one card per
        table.
      </p>
      <div className="mx-auto grid max-w-3xl gap-8 p-6 print:p-0">
        {cards.map((c) => (
          <section
            key={c.url}
            className="card flex flex-col items-center gap-4 rounded-2xl border-4 border-black p-8 text-center"
          >
            <p className="text-lg font-semibold tracking-widest uppercase">{copy.club}</p>
            <h1 className="text-5xl font-black">Scan to play</h1>
            {c.table && <p className="text-3xl font-bold">Table {c.table}</p>}
            <QrCode
              value={c.url}
              label={`QR code to start a ladder game${c.table ? ` at table ${c.table}` : ""}`}
              size={300}
            />
            <ol className="mx-auto max-w-md list-decimal space-y-1 pl-6 text-left text-lg">
              <li>Scan with your phone camera and log in (first time: add your name).</li>
              <li>Pick who you&apos;re playing. You get a QR code.</li>
              <li>They scan it and confirm within {inviteWindowText()}. Game on!</li>
            </ol>
            <p className="text-sm">{copy.tagline}</p>
          </section>
        ))}
      </div>
    </div>
  );
}
