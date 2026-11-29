import type { Metadata } from "next";
import { QrCode } from "@/components/qr-code";
import { linkOrigin } from "../play/origin";
import { BarView } from "./bar-view";
import { loadBar } from "./load";

export const metadata: Metadata = { title: "Ladder · Hove Park Tavern" };
// Reads live data inside try/catch: never prerender.
export const dynamic = "force-dynamic";

/** Full-screen, read-only board for the pub TV. Covers the site header. */
export default async function BarPage() {
  try {
    const initial = await loadBar();
    const playUrl = `${await linkOrigin()}/play`;
    return (
      <BarView
        initial={initial}
        loadedAt={Date.now()}
        playQr={
          <QrCode
            value={playUrl}
            label="QR code: scan to start a ladder game"
            fluid
            className="rounded-lg p-[0.6vh] shadow-none"
          />
        }
      />
    );
  } catch (e) {
    console.error("[bar] couldn't load bar data", e);
    return (
      <div className="felt fixed inset-0 z-50 flex items-center justify-center bg-background text-foreground">
        <p className="font-display text-[4vh] font-bold text-brass">
          Board unavailable. Retrying shortly…
        </p>
        <meta httpEquiv="refresh" content="30" />
      </div>
    );
  }
}
