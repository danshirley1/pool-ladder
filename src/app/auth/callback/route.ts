import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/auth/safe-next";
import { createUserClient } from "@/lib/supabase/server";

/** Magic-link landing: swap the code for a session cookie, then go to `next`. */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  const failed = NextResponse.redirect(new URL("/login?error=1", request.url));
  if (!code) return failed;

  try {
    const supabase = await createUserClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) return failed;
  } catch {
    return failed;
  }
  return NextResponse.redirect(new URL(safeNext(searchParams.get("next")) ?? "/", request.url));
}
