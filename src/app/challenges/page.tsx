import { redirect } from "next/navigation";

/** Challenges now live on /matches. Keep old links, emails and ?next= working (search params kept). */
export default async function ChallengesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    for (const v of Array.isArray(value) ? value : value === undefined ? [] : [value]) {
      params.append(key, v);
    }
  }
  const query = params.toString();
  redirect(query ? `/matches?${query}` : "/matches");
}
