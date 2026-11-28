import { createUserClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function BoardPage() {
  const supabase = await createUserClient();
  const { data: players, error } = await supabase
    .from("players")
    .select("id, display_name, position")
    .eq("active", true)
    .order("position");

  return (
    <main className="mx-auto max-w-md p-6">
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
