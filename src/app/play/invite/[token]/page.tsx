import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { QrCode } from "@/components/qr-code";
import { createUserClient } from "@/lib/supabase/server";
import { inviteStatus } from "@/server/ladder/play";
import { currentUserAndPlayer } from "../../../join/current";
import { linkOrigin } from "../../origin";
import { PlayMessage, PlayScreen } from "../../shared";
import { InviteLive } from "./invite-live";

export const metadata: Metadata = { title: "Show your QR · Hove Park Tavern Ladder" };
export const dynamic = "force-dynamic";

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token: raw } = await params;
  const token = decodeURIComponent(raw).slice(0, 1000);
  const self = `/play/invite/${encodeURIComponent(token)}`;

  const { user, playerId } = await currentUserAndPlayer();
  if (!user) redirect(`/login?next=${encodeURIComponent(self)}`);
  if (!playerId) redirect(`/join?next=${encodeURIComponent(self)}`);

  const status = await inviteStatus(await createUserClient(), playerId, token, "inviter").catch(
    (e) => {
      console.error("[play] invite status failed", e instanceof Error ? e.message : String(e));
      return null;
    },
  );
  if (!status) {
    return (
      <PlayMessage
        title="That invite isn't available"
        body="The link is broken or the invite isn't yours."
        action={{ href: "/play", label: "Start a game" }}
        icon="blocked"
      />
    );
  }

  const confirmUrl = `${await linkOrigin()}/play/confirm/${encodeURIComponent(token)}`;
  return (
    <PlayScreen title="Scan to play" table={status.table}>
      <InviteLive
        token={token}
        initial={status}
        qr={
          <QrCode
            value={confirmUrl}
            label={`QR code for ${status.partnerName} to confirm the game`}
            fluid
            className="shadow-none"
          />
        }
      />
    </PlayScreen>
  );
}
