import type { Metadata } from "next";
import { FeltPage, FormError } from "@/components/felt";
import { formatLastPlayed } from "@/components/board/view-model";
import { createUserClient } from "@/lib/supabase/server";
import type { BoardRow } from "@/server/ladder/board";
import { getBoardRows } from "@/server/ladder/queries";
import { staffPageGuard } from "../guard";
import { AddPlayerForm, ToggleActive } from "./forms";

export const metadata: Metadata = { title: "Players · Staff · Hove Park Tavern Ladder" };
// Reads the session/DB per request (sometimes inside try/catch): never prerender.
export const dynamic = "force-dynamic";

export default async function StaffPlayersPage() {
  await staffPageGuard("/staff/players");

  let rows: BoardRow[] | null = null;
  try {
    rows = await getBoardRows(await createUserClient());
  } catch (e) {
    console.error("[staff] couldn't load players", e);
  }
  const now = Date.now();

  return (
    <FeltPage title="Players" width="max-w-2xl">
      <section aria-labelledby="add-player" className="mb-8 rounded-md border border-brass/40 p-4">
        <h2 id="add-player" className="mb-3 text-lg font-semibold text-brass">
          Add a managed player
        </h2>
        <AddPlayerForm />
      </section>

      <section aria-labelledby="all-players">
        <h2 id="all-players" className="mb-2 text-lg font-semibold text-brass">
          Everyone ({rows?.length ?? 0})
        </h2>
        {!rows ? (
          <FormError>Couldn&apos;t load players. Try again in a moment.</FormError>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <caption className="sr-only">All players, including inactive ones</caption>
              <thead>
                <tr className="border-b border-brass/40 text-xs text-brass uppercase">
                  <th scope="col" className="px-2 py-2">
                    Pos
                  </th>
                  <th scope="col" className="px-2 py-2">
                    Name
                  </th>
                  <th scope="col" className="px-2 py-2">
                    Type
                  </th>
                  <th scope="col" className="px-2 py-2">
                    Last played
                  </th>
                  <th scope="col" className="px-2 py-2">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr
                    key={r.playerId}
                    className={`border-b border-cream/10 ${r.active ? "" : "text-cream/50"}`}
                  >
                    <td className="px-2 py-2 tabular-nums">{r.position}</td>
                    <th scope="row" className="px-2 py-2 font-medium">
                      {r.displayName}
                    </th>
                    <td className="px-2 py-2">{r.managed ? "Managed" : "Self-serve"}</td>
                    <td className="px-2 py-2">{formatLastPlayed(r.lastPlayedAt, now)}</td>
                    <td className="px-2 py-2 whitespace-nowrap">
                      <span className="mr-2">{r.active ? "Active" : "Inactive"}</span>
                      <ToggleActive playerId={r.playerId} name={r.displayName} active={r.active} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-3 text-xs text-cream/60">
          Inactive players keep their place but are hidden from the board and can&apos;t be
          challenged. Removing a player completely isn&apos;t possible yet.
        </p>
      </section>
    </FeltPage>
  );
}
