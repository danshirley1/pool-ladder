import type { Metadata } from "next";
import Link from "next/link";
import { FeltPage } from "@/components/felt";
import { QrCode } from "@/components/qr-code";
import { siteCopy } from "@/lib/content/site";
import { publicEnv } from "@/lib/env";
import { joinUrl } from "@/lib/ladder/copy";

export const metadata: Metadata = {
  title: "Welcome · Hove Park Tavern Ladder",
  description: "A house 8-ball ladder at Hove Park Tavern. Challenge up. Winner takes the spot.",
};

function siteJoinUrl(): string | null {
  try {
    return joinUrl(publicEnv().NEXT_PUBLIC_SITE_URL);
  } catch {
    return null;
  }
}

export default async function WelcomePage() {
  const copy = siteCopy();
  const join = siteJoinUrl();

  return (
    <FeltPage title={copy.welcome.headline} intro={copy.subtitle} width="max-w-2xl">
      <p className="mb-2 text-xl font-semibold text-cream">{copy.tagline}</p>
      <p className="mb-6 text-lg text-cream/90">{copy.welcome.lede}</p>

      <div className="mb-8 space-y-4 text-cream/85">
        {copy.welcome.body.map((p) => (
          <p key={p}>{p}</p>
        ))}
      </div>

      <ul className="mb-8 grid gap-3 sm:grid-cols-3">
        {copy.welcome.invites.map((i) => (
          <li key={i.title} className="rounded-md border border-brass/40 bg-felt-dark/50 p-4">
            <p className="font-semibold text-brass">{i.title}</p>
            <p className="mt-1 text-sm text-cream/80">{i.body}</p>
          </li>
        ))}
      </ul>

      <section
        aria-labelledby="join-heading"
        className="mb-8 rounded-md border-2 border-brass bg-felt-dark/60 p-5 text-center"
      >
        {join ? (
          <>
            <h2 id="join-heading" className="text-sm tracking-wide text-brass uppercase">
              {copy.welcome.joinLabel}
            </h2>
            <div className="mt-3 flex justify-center">
              <QrCode value={join} label="QR code to join the ladder" size={220} />
            </div>
            <a href={join} className="mt-2 block text-2xl font-bold break-all text-cream underline">
              {join.replace(/^https?:\/\//, "")}
            </a>
          </>
        ) : (
          <h2 id="join-heading" className="text-xl font-semibold text-brass">
            {copy.welcome.joinFallback}
          </h2>
        )}
      </section>

      <nav aria-label="Get started" className="flex flex-wrap gap-3">
        <Link
          href="/join"
          className="rounded-md bg-brass px-4 py-2 font-semibold text-felt-dark hover:bg-brass-dark"
        >
          Join the ladder
        </Link>
        <Link
          href="/how-it-works"
          className="rounded-md border border-brass/60 px-4 py-2 text-brass hover:bg-felt-light"
        >
          How it works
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
