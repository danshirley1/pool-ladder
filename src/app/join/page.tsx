import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { FeltPage } from "@/components/felt";
import { Card } from "@/components/ui/card";
import { safeNext } from "@/lib/auth/safe-next";
import { joinGateHref, loginFromJoinHref } from "@/server/ladder/public-paths";
import { LoginForm } from "../login/login-form";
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
  // Logged out: this is the sign-up page. Step 1 is the email link, which brings them back here
  // (same next) for step 2, the name form.
  if (!user) {
    return (
      <FeltPage
        title="Sign up"
        intro="This is how you join the Hove Park Tavern ladder. We'll email you a link, no password needed. Open it, then add your name to the board."
      >
        <Card className="border border-brass/30 bg-felt-dark/70 px-5 py-6 ring-0">
          <LoginForm next={joinGateHref(next)} mode="signup" />
        </Card>
        <p className="mt-5 text-center text-base text-cream">
          Already registered?{" "}
          <Link href={loginFromJoinHref(next)} className="text-brass underline underline-offset-4">
            Log in
          </Link>
        </p>
      </FeltPage>
    );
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
