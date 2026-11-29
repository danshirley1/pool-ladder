import { ClipboardList, Printer, UserCog, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { FeltPage } from "@/components/felt";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { createUserClient } from "@/lib/supabase/server";
import { getBoardRows, getStaffQueue } from "@/server/ladder/queries";
import { currentStaffRole } from "@/server/auth/resolve-actor";
import { staffPageGuard } from "./guard";

export const metadata: Metadata = { title: "Staff · Hove Park Tavern Ladder" };
// Reads the session/DB per request (sometimes inside try/catch): never prerender.
export const dynamic = "force-dynamic";

/** Counts for the dashboard cards; null when a read fails (the card just shows no count). */
async function dashboardCounts(): Promise<{ players: number | null; queue: number | null }> {
  try {
    const db = await createUserClient();
    const [rows, queue] = await Promise.allSettled([getBoardRows(db), getStaffQueue(db)]);
    return {
      players: rows.status === "fulfilled" ? rows.value.filter((r) => r.active).length : null,
      queue: queue.status === "fulfilled" ? queue.value.length : null,
    };
  } catch (e) {
    console.error("[staff] couldn't load dashboard counts", e);
    return { players: null, queue: null };
  }
}

function DashCard({
  href,
  icon,
  title,
  body,
  count,
}: {
  href: string;
  icon: ReactNode;
  title: string;
  body: ReactNode;
  count?: ReactNode;
}) {
  return (
    <li>
      <Link
        href={href}
        className="block rounded-xl focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none"
      >
        <Card className="min-h-28 flex-row items-center gap-4 border border-brass/40 bg-felt-dark/70 px-4 ring-0 transition-colors hover:border-brass hover:bg-felt-light/40">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-brass/15 text-brass">
            {icon}
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-2 font-display text-xl font-bold tracking-wide text-brass">
              {title}
              {count}
            </span>
            <span className="mt-1 block text-sm text-muted-foreground">{body}</span>
          </span>
        </Card>
      </Link>
    </li>
  );
}

export default async function StaffHome() {
  await staffPageGuard("/staff");
  const [counts, role] = await Promise.all([dashboardCounts(), currentStaffRole()]);
  return (
    <FeltPage title="Staff" intro="Run the ladder for players who don't use the app." width="md">
      <ul className="grid gap-3">
        <DashCard
          href="/staff/results"
          icon={<ClipboardList aria-hidden className="size-6" />}
          title="Results"
          body="Enter results for managed players, and confirm or void pending and disputed ones."
          count={
            counts.queue !== null && (
              <Badge
                variant={counts.queue > 0 ? "default" : "secondary"}
                className="font-sans font-bold"
              >
                {counts.queue}
                <span className="sr-only"> waiting or disputed</span>
              </Badge>
            )
          }
        />
        <DashCard
          href="/staff/players"
          icon={<Users aria-hidden className="size-6" />}
          title="Players"
          body="See everyone, add players without a login, mark players inactive."
          count={
            counts.players !== null && (
              <Badge variant="secondary" className="font-sans font-bold">
                {counts.players}
                <span className="sr-only"> active</span>
              </Badge>
            )
          }
        />
        {role === "super_admin" && (
          <DashCard
            href="/staff/users"
            icon={<UserCog aria-hidden className="size-6" />}
            title="Users"
            body="See everyone with an account and give or remove staff access."
          />
        )}
        <DashCard
          href="/play/print?tables=4"
          icon={<Printer aria-hidden className="size-6" />}
          title="Print QR cards"
          body={<>&quot;Scan to play&quot; cards for the tables (change ?tables= for how many).</>}
        />
      </ul>
    </FeltPage>
  );
}
