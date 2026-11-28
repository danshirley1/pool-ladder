import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { FeltPage } from "@/components/felt";
import { currentUserAndPlayer } from "./current";
import { JoinForm } from "./join-form";

export const metadata: Metadata = { title: "Join · Hove Park Tavern Ladder" };

export default async function JoinPage() {
  const { user, playerId } = await currentUserAndPlayer();
  if (!user) redirect("/login?next=/join");
  if (playerId) redirect("/?notice=already_on_ladder");

  return (
    <FeltPage
      title="Join the ladder"
      intro="New players start at the bottom. Challenge your way up."
    >
      <JoinForm />
    </FeltPage>
  );
}
