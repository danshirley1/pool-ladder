import type { Metadata } from "next";
import Link from "next/link";
import { QrCode } from "@/components/qr-code";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { siteCopy } from "@/lib/content/site";
import { publicEnv } from "@/lib/env";
import { joinUrl } from "@/lib/ladder/copy";
import { currentUserAndPlayer } from "./join/current";

// Signed-in visitors see the page without sign-up calls to action: read the session per request.
export const dynamic = "force-dynamic";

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

/** Signed in (any session)? Then no join buttons or join QR. Errors count as signed out. */
async function isSignedIn(): Promise<boolean> {
  try {
    return !!(await currentUserAndPlayer()).user;
  } catch (e) {
    console.error("[welcome] couldn't read the session", e);
    return false;
  }
}

/** Home: the welcome page. Signed-in visitors get the same page without sign-up calls to action. */
export default async function WelcomePage() {
  const copy = siteCopy();
  const join = siteJoinUrl();
  const signedIn = await isSignedIn();
  const steps = copy.howItWorks.steps.slice(0, 3);

  return (
    <div className="mx-auto w-full max-w-2xl px-4 2xl:max-w-3xl py-6 text-cream">
      {/* Hero */}
      <section className="felt mb-8 rounded-2xl border border-brass/40 px-5 py-8 text-center shadow-lg sm:px-8">
        <p className="text-sm font-semibold tracking-widest text-brass/90 uppercase">
          {copy.subtitle}
        </p>
        <h1 className="mt-2 font-display text-5xl leading-none font-bold tracking-wide text-brass sm:text-6xl">
          {copy.welcome.headline}
        </h1>
        <p className="mt-4 text-xl font-semibold">{copy.tagline}</p>
        <p className="mx-auto mt-3 max-w-prose text-lg text-cream/90">{copy.welcome.lede}</p>
        <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
          {!signedIn && (
            <Button asChild size="lg" className="h-14 px-8 text-lg">
              <Link href="/join">Join the ladder</Link>
            </Button>
          )}
          <Button asChild size="lg" variant="outline" className="h-14 px-8 text-lg">
            <Link href="/board">See the board</Link>
          </Button>
        </div>
      </section>

      <div className="mb-8 space-y-4 text-cream/85">
        {copy.welcome.body.map((p) => (
          <p key={p}>{p}</p>
        ))}
      </div>

      <section aria-labelledby="steps-heading" className="mb-8">
        <h2
          id="steps-heading"
          className="mb-3 font-display text-2xl font-bold tracking-wide text-brass"
        >
          How it works
        </h2>
        <ol className="grid gap-3 sm:grid-cols-3">
          {steps.map((s, i) => (
            <li key={s.title}>
              <Card className="h-full gap-2 border border-brass/30 bg-felt-dark/60 px-4 ring-0">
                <span
                  aria-hidden="true"
                  className="flex size-9 items-center justify-center rounded-full bg-brass font-display text-lg font-bold text-felt-dark"
                >
                  {i + 1}
                </span>
                <p className="font-semibold text-brass">{s.title}</p>
                <p className="text-sm text-cream/80">{s.body}</p>
              </Card>
            </li>
          ))}
        </ol>
        <Link
          href="/how-it-works"
          className="mt-3 inline-block text-sm text-brass underline underline-offset-4"
        >
          All the rules
        </Link>
      </section>

      <ul className="mb-8 grid gap-3 sm:grid-cols-3">
        {copy.welcome.invites.map((i) => (
          <li key={i.title} className="rounded-xl border border-brass/30 bg-felt-dark/50 p-4">
            <p className="font-semibold text-brass">{i.title}</p>
            <p className="mt-1 text-sm text-cream/80">{i.body}</p>
          </li>
        ))}
      </ul>

      {!signedIn && (
        <Card
          aria-labelledby="join-heading"
          className="mb-8 items-center border-2 border-brass bg-felt-dark/70 px-5 py-6 text-center ring-0"
        >
          {join ? (
            <>
              <h2
                id="join-heading"
                className="font-display text-xl font-bold tracking-widest text-brass uppercase"
              >
                {copy.welcome.joinLabel}
              </h2>
              <div className="w-full max-w-[240px]">
                <QrCode value={join} label="QR code to join the ladder" fluid />
              </div>
              <a href={join} className="block text-2xl font-bold break-all text-cream underline">
                {join.replace(/^https?:\/\//, "")}
              </a>
            </>
          ) : (
            <h2 id="join-heading" className="font-display text-2xl font-bold text-brass">
              {copy.welcome.joinFallback}
            </h2>
          )}
        </Card>
      )}

      <nav aria-label="Get started" className="flex flex-wrap gap-3">
        {!signedIn && (
          <Button asChild size="lg">
            <Link href="/join">Join the ladder</Link>
          </Button>
        )}
        <Button asChild size="lg" variant="outline">
          <Link href="/how-it-works">How it works</Link>
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link href="/board">See the board</Link>
        </Button>
      </nav>
    </div>
  );
}
