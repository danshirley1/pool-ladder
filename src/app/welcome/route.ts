import type { NextRequest } from "next/server";

/**
 * The welcome page now lives at `/`: keep old links and posters working (query preserved).
 * A relative Location keeps whatever host the visitor used.
 */
export function GET(request: NextRequest) {
  return new Response(null, {
    status: 308,
    headers: { Location: `/${request.nextUrl.search}` },
  });
}
