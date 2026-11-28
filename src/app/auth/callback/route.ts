import { NextResponse, type NextRequest } from "next/server";
import { redirectOrigin } from "@/lib/auth/redirect-origin";
import { safeNext } from "@/lib/auth/safe-next";
import { publicEnv } from "@/lib/env";
import { createUserClient } from "@/lib/supabase/server";

/** Same origin rule as the login action: site URL, else a local Host, else 127.0.0.1:3000. */
function origin(request: NextRequest): string {
  let siteUrl: string | undefined;
  try {
    siteUrl = publicEnv().NEXT_PUBLIC_SITE_URL;
  } catch {
    siteUrl = undefined;
  }
  return redirectOrigin({ siteUrl, host: request.headers.get("host") });
}

/** Magic-link landing: swap the code for a session cookie, then go to `next`. */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const base = origin(request);
  const failed = () => NextResponse.redirect(new URL("/login?error=1", base));

  const code = searchParams.get("code");
  if (!code) return failed();

  try {
    const supabase = await createUserClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      // Never log the code or tokens; status/code identify the failure.
      console.error("[auth] code exchange failed", error.status ?? "", error.code ?? "");
      return failed();
    }
  } catch (e) {
    console.error("[auth] code exchange threw", e instanceof Error ? e.message : String(e));
    return failed();
  }
  return NextResponse.redirect(new URL(safeNext(searchParams.get("next")) ?? "/", base));
}
