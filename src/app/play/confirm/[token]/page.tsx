import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createUserClient } from "@/lib/supabase/server";
import { partnerView } from "@/server/ladder/play";
import { currentUserAndPlayer } from "../../../join/current";
import { GameOn, PlayMessage, PlayScreen } from "../../shared";
import { ConfirmForm } from "./confirm-form";

export const metadata: Metadata = { title: "Confirm your game · Hove Park Tavern Ladder" };
export const dynamic = "force-dynamic";

export default async function ConfirmPage({ params }: { params: Promise<{ token: string }> }) {
  const { token: raw } = await params;
  const token = decodeURIComponent(raw).slice(0, 1000);
  const self = `/play/confirm/${encodeURIComponent(token)}`;

  const { user, playerId } = await currentUserAndPlayer();
  // New players sign in, join the ladder, then come straight back here.
  if (!user)
    redirect(`/login?next=${encodeURIComponent(`/join?next=${encodeURIComponent(self)}`)}`);
  if (!playerId) redirect(`/join?next=${encodeURIComponent(self)}`);

  const view = await partnerView(await createUserClient(), playerId, token).catch((e) => {
    console.error("[play] confirm view failed", e instanceof Error ? e.message : String(e));
    return { kind: "invalid" as const };
  });

  switch (view.kind) {
    case "invalid":
      return (
        <PlayMessage
          title="That QR code isn't valid"
          body="Ask the other player to show it again, or start a game yourself."
          action={{ href: "/play", label: "Start a game" }}
          icon="blocked"
        />
      );
    case "own":
      return (
        <PlayMessage
          title="That's your own invite"
          body={`You can't confirm your own invite — show it to ${view.partnerName}.`}
          icon="info"
        />
      );
    case "other":
      return (
        <PlayMessage
          title="Not for you"
          body="This invite is for someone else."
          action={{ href: "/play", label: "Start your own game" }}
          icon="blocked"
        />
      );
  }

  const s = view.status;
  if (s.state === "confirmed") {
    return (
      <PlayScreen title="You're set" table={s.table}>
        <GameOn
          me={{ name: s.partnerName, rank: s.partnerRank }}
          them={{ name: s.inviterName, rank: s.inviterRank }}
          table={s.table}
          otherPlayerId={s.otherPlayerId}
        />
      </PlayScreen>
    );
  }
  if (s.state === "finished") {
    return (
      <PlayMessage
        title="Already set up"
        body={`Your game with ${s.inviterName} from this invite has already been played or withdrawn. Start a new one to play again.`}
        action={{ href: "/play", label: "Start again" }}
      />
    );
  }
  if (s.state === "expired") {
    return (
      <PlayMessage
        title="This invite has expired"
        body={`Ask ${s.inviterName} to start again.`}
        action={{ href: "/play", label: "Start a game" }}
        icon="expired"
      />
    );
  }
  if (s.state === "cancelled") {
    return (
      <PlayMessage
        title="This invite was cancelled"
        body={`Ask ${s.inviterName} to start again.`}
        action={{ href: "/play", label: "Start a game" }}
        icon="blocked"
      />
    );
  }
  return (
    <PlayScreen title="Ready to play?" table={s.table}>
      <ConfirmForm
        token={token}
        inviterName={s.inviterName}
        expiresAt={s.expiresAt}
        serverNow={s.serverNow}
      />
    </PlayScreen>
  );
}
