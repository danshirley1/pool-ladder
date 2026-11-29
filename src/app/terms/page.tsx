import type { Metadata } from "next";
import { LegalPage } from "@/components/legal-page";
import { TERMS } from "@/lib/content/legal";

export const metadata: Metadata = { title: "Terms of use · Hove Park Tavern Ladder" };

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of use"
      doc={TERMS}
      other={{ href: "/privacy", label: "Privacy policy" }}
    />
  );
}
