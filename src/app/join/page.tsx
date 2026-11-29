import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { FeltPage } from "@/components/felt";
import { Card } from "@/components/ui/card";
import { safeNext } from "@/lib/auth/safe-next";
import { currentUserAndPlayer } from "./current";
import { JoinForm } from "./join-form";

export const metadata: Metadata = { title: "Join · Hove Park Tavern Ladder" };

export default async function JoinPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const raw = (await searchParams).next;
  const next = safeNext(Array.isArray(raw) ? raw[0] : raw);
  const { user, playerId } = await currentUserAndPlayer();
  if (!user) {
    const self = next ? `/join?next=${encodeURIComponent(next)}` : "/join";
    redirect(`/login?next=${encodeURIComponent(self)}`);
  }
  if (playerId) redirect(next ?? "/board?notice=already_on_ladder");

  return (
    <FeltPage
      title="Join the ladder"
      intro="New players start at the bottom. Challenge your way up."
    >
      <Card className="border border-brass/30 bg-felt-dark/70 px-5 py-6 ring-0">
        <JoinForm next={next} />
      </Card>
    </FeltPage>
  );
}
