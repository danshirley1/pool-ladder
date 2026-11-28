import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { currentUserAndPlayer } from "./current";
import { JoinForm } from "./join-form";

export const metadata: Metadata = { title: "Join · Hove Park Tavern Ladder" };
export const dynamic = "force-dynamic";

export default async function JoinPage() {
  const { user, playerId } = await currentUserAndPlayer();
  if (!user) redirect("/login?next=/join");
  if (playerId) redirect("/?notice=already_on_ladder");

  return (
    <main className="mx-auto max-w-sm p-6">
      <h1 className="mb-1 text-2xl font-bold text-green-900">Join the ladder</h1>
      <p className="mb-4 text-sm text-neutral-600">
        New players start at the bottom. Challenge your way up.
      </p>
      <JoinForm />
    </main>
  );
}
