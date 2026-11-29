import type { Metadata } from "next";
import { FeltPage, FormError } from "@/components/felt";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Empty, EmptyDescription } from "@/components/ui/empty";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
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
    <FeltPage title="Players" width="lg">
      <Card
        aria-labelledby="add-player"
        className="mb-8 border border-brass/30 bg-felt-dark/70 px-4 ring-0"
      >
        <h2 id="add-player" className="font-display text-xl font-bold tracking-wide text-brass">
          Add a managed player
        </h2>
        <AddPlayerForm />
      </Card>

      <section aria-labelledby="all-players">
        <h2
          id="all-players"
          className="mb-2 flex items-center gap-2 font-display text-xl font-bold tracking-wide text-brass"
        >
          Everyone
          {rows && (
            <Badge variant="secondary" className="font-sans">
              {rows.length}
            </Badge>
          )}
        </h2>
        {!rows ? (
          <FormError>Couldn&apos;t load players. Try again in a moment.</FormError>
        ) : rows.length === 0 ? (
          <Empty className="border border-brass/30 bg-felt-dark/40 p-5">
            <EmptyDescription className="text-cream/80">
              Nobody on the ladder yet. Add a managed player above.
            </EmptyDescription>
          </Empty>
        ) : (
          <>
            {/* Phones: one card per player. */}
            <ul className="space-y-2 md:hidden">
              {rows.map((r) => (
                <li key={r.playerId}>
                  <Card
                    size="sm"
                    className={cn(
                      "border border-cream/10 bg-felt-dark/50 px-4 ring-0",
                      !r.active && "opacity-70",
                    )}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <p className="min-w-0">
                        <span className="mr-2 font-display text-lg font-bold text-brass tabular-nums">
                          #{r.position}
                        </span>
                        <span className="font-semibold break-words">{r.displayName}</span>
                      </p>
                      <StatusBadge active={r.active} />
                    </div>
                    <p className="text-muted-foreground">
                      {r.managed ? "Managed" : "Self-serve"} · Last played{" "}
                      {formatLastPlayed(r.lastPlayedAt, now)}
                    </p>
                    <div>
                      <ToggleActive
                        key={`${r.playerId}-${r.active}`}
                        playerId={r.playerId}
                        name={r.displayName}
                        active={r.active}
                      />
                    </div>
                  </Card>
                </li>
              ))}
            </ul>

            {/* md and up: a table. */}
            <Card className="hidden overflow-hidden bg-felt-dark/60 py-0 ring-brass/30 md:flex">
              <Table>
                <caption className="sr-only">All players, including inactive ones</caption>
                <TableHeader>
                  <TableRow className="border-brass/40 hover:bg-transparent">
                    {["Pos", "Name", "Type", "Last played", "Status"].map((h) => (
                      <TableHead
                        key={h}
                        scope="col"
                        className="text-xs font-semibold tracking-wide text-brass uppercase"
                      >
                        {h}
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((r) => (
                    <TableRow
                      key={r.playerId}
                      className={cn(
                        "border-cream/10 hover:bg-felt-light/30",
                        !r.active && "text-cream/60",
                      )}
                    >
                      <TableCell className="font-display text-base font-bold text-brass tabular-nums">
                        {r.position}
                      </TableCell>
                      <TableHead scope="row" className="font-medium text-inherit">
                        {r.displayName}
                      </TableHead>
                      <TableCell>{r.managed ? "Managed" : "Self-serve"}</TableCell>
                      <TableCell>{formatLastPlayed(r.lastPlayedAt, now)}</TableCell>
                      <TableCell>
                        <span className="flex items-center gap-2">
                          <StatusBadge active={r.active} />
                          <ToggleActive
                            key={`${r.playerId}-${r.active}`}
                            playerId={r.playerId}
                            name={r.displayName}
                            active={r.active}
                          />
                        </span>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          </>
        )}
        <p className="mt-3 text-xs text-muted-foreground">
          Inactive players keep their place but are hidden from the board and can&apos;t be
          challenged. Removing a player completely isn&apos;t possible yet.
        </p>
      </section>
    </FeltPage>
  );
}

function StatusBadge({ active }: { active: boolean }) {
  return (
    <Badge
      variant="outline"
      className={active ? "border-brass/50 text-brass" : "border-cream/30 text-cream/70"}
    >
      {active ? "Active" : "Inactive"}
    </Badge>
  );
}
