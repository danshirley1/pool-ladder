import type { Metadata } from "next";
import { BarView } from "./bar-view";
import { loadBar } from "./load";

export const metadata: Metadata = { title: "Ladder · Hove Park Tavern" };
// Reads live data inside try/catch: never prerender.
export const dynamic = "force-dynamic";

/** Full-screen, read-only board for the pub TV. Covers the site header. */
export default async function BarPage() {
  try {
    const initial = await loadBar();
    return <BarView initial={initial} loadedAt={Date.now()} />;
  } catch (e) {
    console.error("[bar] couldn't load bar data", e);
    return (
      <div className="felt fixed inset-0 z-50 flex items-center justify-center bg-felt text-cream">
        <p className="text-[4vh] text-brass">Board unavailable. Retrying shortly…</p>
        <meta httpEquiv="refresh" content="30" />
      </div>
    );
  }
}
