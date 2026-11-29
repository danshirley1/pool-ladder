import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { loggedOutGate } from "@/server/ladder/public-paths";

/**
 * Refreshes the Supabase auth session cookie on each request, and keeps logged-out visitors to
 * the public allowlist (welcome, how it works, login/join, terms, privacy, the pub TV). Anything
 * else goes to the sign-up gate (/join?next=…), or staff login for /staff; private API routes get
 * 401. Deny by default, so a new page is private. Pages still check the session and staff
 * membership themselves.
 */
export async function middleware(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return NextResponse.next({ request });

  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (toSet) => {
        toSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        toSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname, search } = request.nextUrl;
  if (user) return response;

  const gate = loggedOutGate(pathname, search);
  if (gate.kind === "allow") return response;
  const blocked =
    gate.kind === "redirect"
      ? NextResponse.redirect(new URL(gate.to, request.url))
      : NextResponse.json(
          { error: "Log in to see this." },
          { status: 401, headers: { "Cache-Control": "no-store" } },
        );
  response.cookies.getAll().forEach((c) => blocked.cookies.set(c));
  return blocked;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
