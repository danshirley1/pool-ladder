import type { Metadata } from "next";
import { LegalPage } from "@/components/legal-page";
import { PRIVACY } from "@/lib/content/legal";

export const metadata: Metadata = { title: "Privacy policy · Hove Park Tavern Ladder" };

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy policy"
      doc={PRIVACY}
      other={{ href: "/terms", label: "Terms of use" }}
    />
  );
}
