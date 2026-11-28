import type { Metadata } from "next";
import Link from "next/link";
import { FeltPage } from "@/components/felt";
import { staffPageGuard } from "./guard";

export const metadata: Metadata = { title: "Staff · Hove Park Tavern Ladder" };
// Reads the session/DB per request (sometimes inside try/catch): never prerender.
export const dynamic = "force-dynamic";

export default async function StaffHome() {
  await staffPageGuard("/staff");
  return (
    <FeltPage title="Staff" intro="Run the ladder for players who don't use the app.">
      <ul className="space-y-3">
        <li>
          <Link
            href="/staff/players"
            className="block rounded-md border border-brass/50 bg-felt-dark/50 p-4 hover:bg-felt-light"
          >
            <span className="font-semibold text-brass">Players</span>
            <span className="block text-sm text-cream/75">
              See everyone, add players without a login, mark players inactive.
            </span>
          </Link>
        </li>
        <li>
          <Link
            href="/play/print?tables=4"
            className="block rounded-md border border-brass/50 bg-felt-dark/50 p-4 hover:bg-felt-light"
          >
            <span className="font-semibold text-brass">Print QR cards</span>
            <span className="block text-sm text-cream/75">
              &quot;Scan to play&quot; cards for the tables (change ?tables= for how many).
            </span>
          </Link>
        </li>
        <li>
          <Link
            href="/staff/results"
            className="block rounded-md border border-brass/50 bg-felt-dark/50 p-4 hover:bg-felt-light"
          >
            <span className="font-semibold text-brass">Results</span>
            <span className="block text-sm text-cream/75">
              Enter results for managed players, and confirm or void pending and disputed ones.
            </span>
          </Link>
        </li>
      </ul>
    </FeltPage>
  );
}
