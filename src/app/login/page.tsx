import type { Metadata } from "next";
import Link from "next/link";
import { FeltPage } from "@/components/felt";
import { Card } from "@/components/ui/card";
import { safeNext } from "@/lib/auth/safe-next";
import { signUpFromLoginHref } from "@/server/ladder/public-paths";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Log in · Hove Park Tavern Ladder" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[]; error?: string | string[] }>;
}) {
  const params = await searchParams;
  const next = safeNext(Array.isArray(params.next) ? params.next[0] : params.next);
  const linkFailed = params.error !== undefined;

  return (
    <FeltPage title="Log in" intro="We'll email you a link. No password needed.">
      <Card className="border border-brass/30 bg-felt-dark/70 px-5 py-6 ring-0">
        <LoginForm next={next} linkFailed={linkFailed} />
      </Card>
      <p className="mt-4 text-center text-sm text-cream/75">
        New to the ladder?{" "}
        <Link href={signUpFromLoginHref(next)} className="text-brass underline underline-offset-4">
          Join the ladder
        </Link>
      </p>
    </FeltPage>
  );
}
