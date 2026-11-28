import type { Metadata } from "next";
import Link from "next/link";
import { FeltPage } from "@/components/felt";
import { siteCopy } from "@/lib/content/site";

export const metadata: Metadata = {
  title: "How it works · Hove Park Tavern Ladder",
  description: "How the Hove Park Tavern 8-ball ladder works: challenge up, winner takes the spot.",
};

export default function HowItWorksPage() {
  const copy = siteCopy();

  return (
    <FeltPage title="How it works" intro={copy.tagline} width="max-w-2xl">
      <p className="mb-6 text-cream/85">{copy.blurb}</p>

      <ol className="mb-4 space-y-3">
        {copy.howItWorks.steps.map((s, i) => (
          <li
            key={s.title}
            className="flex gap-3 rounded-md border border-brass/40 bg-felt-dark/50 p-4"
          >
            <span
              aria-hidden="true"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brass font-bold text-felt-dark"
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

      <h2 className="mb-3 text-lg font-semibold text-brass">The details</h2>
      <dl className="mb-8 grid gap-3 sm:grid-cols-3">
        {[
          ["When", copy.details.when],
          ["Entry", copy.details.entry],
          ["Rules", copy.details.rules],
        ].map(([term, value]) => (
          <div key={term} className="rounded-md border border-cream/15 p-3">
            <dt className="text-xs tracking-wide text-brass uppercase">{term}</dt>
            <dd className="mt-1 text-sm">{value}</dd>
          </div>
        ))}
      </dl>

      <h2 className="mb-1 text-lg font-semibold text-brass">Prizes</h2>
      <p className="mb-3 text-sm text-cream/75">{copy.prizes.cycle}</p>
      <ul className="mb-8 grid gap-3 sm:grid-cols-3">
        {copy.prizes.list.map((p) => (
          <li key={p.title} className="rounded-md border border-brass/40 bg-felt-dark/50 p-4">
            <p className="font-semibold text-brass">{p.title}</p>
            <p className="mt-1 text-sm text-cream/80">{p.body}</p>
          </li>
        ))}
      </ul>

      <nav aria-label="Get started" className="flex flex-wrap gap-3">
        <Link
          href="/join"
          className="rounded-md bg-brass px-4 py-2 font-semibold text-felt-dark hover:bg-brass-dark"
        >
          Join the ladder
        </Link>
        <Link
          href="/"
          className="rounded-md border border-brass/60 px-4 py-2 text-brass hover:bg-felt-light"
        >
          See the board
        </Link>
      </nav>
    </FeltPage>
  );
}
