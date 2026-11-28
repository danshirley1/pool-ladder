import { createUserClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const NOTICES: Record<string, string> = {
  joined: "You're on the ladder",
  already_on_ladder: "You're already on the ladder",
};

export default async function BoardPage({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string | string[] }>;
}) {
  const { notice: rawNotice } = await searchParams;
  const noticeKey = Array.isArray(rawNotice) ? rawNotice[0] : rawNotice;
  const notice = noticeKey && Object.hasOwn(NOTICES, noticeKey) ? NOTICES[noticeKey] : null;

  const supabase = await createUserClient();
  const { data: players, error } = await supabase
    .from("players")
    .select("id, display_name, position")
    .eq("active", true)
    .order("position");

  return (
    <main className="mx-auto max-w-md p-6">
      {notice && (
        <p
          role="status"
          className="mb-4 rounded-md border border-amber-400/60 bg-amber-50 px-3 py-2 text-sm font-medium text-green-900"
        >
          {notice}
        </p>
      )}
      <h1 className="mb-4 text-2xl font-bold">Hove Park Tavern ladder</h1>
      {error ? (
        <p className="text-red-600">Could not load the board: {error.message}</p>
      ) : (
        <ol className="space-y-1">
          {players?.map((p) => (
            <li key={p.id} className="flex gap-3">
              <span className="w-6 text-right tabular-nums">{p.position}</span>
              <span>{p.display_name}</span>
            </li>
          ))}
        </ol>
      )}
    </main>
  );
}
