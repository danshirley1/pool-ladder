import type { Metadata } from "next";
import Link from "next/link";
import { FeltPage } from "@/components/felt";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { siteCopy } from "@/lib/content/site";

export const metadata: Metadata = {
  title: "How it works · Hove Park Tavern Ladder",
  description: "How the Hove Park Tavern 8-ball ladder works: challenge up, winner takes the spot.",
};

export default function HowItWorksPage() {
  const copy = siteCopy();

  return (
    <FeltPage title="How it works" intro={copy.tagline} width="lg">
      <p className="mb-6 text-cream/85">{copy.blurb}</p>

      <ol className="mb-4 space-y-3">
        {copy.howItWorks.steps.map((s, i) => (
          <li
            key={s.title}
            className="flex gap-3 rounded-xl border border-brass/30 bg-felt-dark/60 p-4"
          >
            <span
              aria-hidden="true"
              className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brass font-display text-lg font-bold text-felt-dark"
            >
              {i + 1}
            </span>
            <div>
              <p className="font-semibold text-brass">{s.title}</p>
              <p className="mt-1 text-sm text-cream/85">{s.body}</p>
            </div>
          </li>
        ))}
      </ol>
      <p className="mb-8 text-sm text-cream/75">
        {copy.howItWorks.resultsNote}{" "}
        <Link href="/report" className="text-brass underline">
          Report a result
        </Link>{" "}
        ·{" "}
        <Link href="/results" className="text-brass underline">
          See all results
        </Link>
      </p>

      <Accordion
        type="multiple"
        defaultValue={["details", "prizes"]}
        className="mb-8 rounded-xl border border-brass/30 bg-felt-dark/50 px-4"
      >
        <AccordionItem value="details" className="border-brass/20">
          <AccordionTrigger className="py-4 font-display text-xl font-bold tracking-wide text-brass hover:no-underline">
            The details
          </AccordionTrigger>
          <AccordionContent>
            <dl className="grid gap-3 sm:grid-cols-3">
              {[
                ["When", copy.details.when],
                ["Entry", copy.details.entry],
                ["Rules", copy.details.rules],
              ].map(([term, value]) => (
                <div key={term} className="rounded-lg border border-cream/15 p-3">
                  <dt className="text-xs tracking-wide text-brass uppercase">{term}</dt>
                  <dd className="mt-1 text-sm">{value}</dd>
                </div>
              ))}
            </dl>
          </AccordionContent>
        </AccordionItem>
        <AccordionItem value="prizes" className="border-brass/20">
          <AccordionTrigger className="py-4 font-display text-xl font-bold tracking-wide text-brass hover:no-underline">
            Prizes
          </AccordionTrigger>
          <AccordionContent>
            <p className="mb-3 text-sm text-cream/75">{copy.prizes.cycle}</p>
            <ul className="grid gap-3 sm:grid-cols-3">
              {copy.prizes.list.map((p) => (
                <li key={p.title} className="rounded-lg border border-brass/30 bg-felt-dark/50 p-4">
                  <p className="font-semibold text-brass">{p.title}</p>
                  <p className="mt-1 text-sm text-cream/80">{p.body}</p>
                </li>
              ))}
            </ul>
          </AccordionContent>
        </AccordionItem>
      </Accordion>

      <nav aria-label="Get started" className="flex flex-wrap gap-3">
        <Button asChild size="lg">
          <Link href="/join">Join the ladder</Link>
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link href="/board">See the board</Link>
        </Button>
      </nav>
    </FeltPage>
  );
}
