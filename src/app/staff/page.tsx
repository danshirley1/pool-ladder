import type { Metadata } from "next";
import Link from "next/link";
import { FeltPage } from "@/components/felt";
import { staffPageGuard } from "./guard";

export const metadata: Metadata = { title: "Staff · Hove Park Tavern Ladder" };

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
        <li className="rounded-md border border-cream/15 p-4 text-cream/60">
          <span className="font-semibold">Results queue</span>
          <span className="block text-sm">
            Coming soon: confirm results for managed players and settle disputes.
          </span>
        </li>
      </ul>
    </FeltPage>
  );
}
