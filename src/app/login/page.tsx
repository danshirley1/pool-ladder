import type { Metadata } from "next";
import { safeNext } from "@/lib/auth/safe-next";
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
    <main className="mx-auto max-w-sm p-6">
      <h1 className="mb-1 text-2xl font-bold text-green-900">Log in</h1>
      <p className="mb-4 text-sm text-neutral-600">
        We&apos;ll email you a link. No password needed.
      </p>
      <LoginForm next={next} linkFailed={linkFailed} />
    </main>
  );
}
