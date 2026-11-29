"use client";

import { Check, Loader2, Search, Send } from "lucide-react";
import { useActionState, useMemo, useState } from "react";
import { FormError } from "@/components/felt";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { createInviteAction, type PlayState } from "./actions";
import { bigButton } from "./shared";
import { filterByName, initials } from "./initials";

const initial: PlayState = { error: null };

export type Partner = { playerId: string; name: string; position: number };

/**
 * Pick a partner (one tap selects a full-width row), then send from the sticky bar. The list is
 * filtered on the client; the chosen player is posted as `partnerId` (and `table`, if any).
 */
export function PartnerPicker({ partners, table }: { partners: Partner[]; table: string | null }) {
  const [state, action, pending] = useActionState(createInviteAction, initial);
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const shown = useMemo(() => filterByName(partners, q), [q, partners]);
  const chosen = partners.find((p) => p.playerId === selected) ?? null;

  return (
    <form action={action} className="flex flex-col gap-3">
      {selected && <input type="hidden" name="partnerId" value={selected} />}
      {table && <input type="hidden" name="table" value={table} />}

      {partners.length > 3 && (
        <label className="relative block">
          <span className="sr-only">Search players</span>
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-brass/80"
          />
          <Input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by name…"
            className="h-12 rounded-xl bg-felt-dark pl-12 text-lg md:text-lg"
          />
        </label>
      )}

      {state.error && <FormError>{state.error}</FormError>}

      {shown.length === 0 ? (
        <p className="text-muted-foreground">No one matches “{q}”.</p>
      ) : (
        <ul className="flex flex-col gap-2" aria-label="Players you can play">
          {shown.map((p) => {
            const on = p.playerId === selected;
            return (
              <li key={p.playerId}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => setSelected(on ? null : p.playerId)}
                  className={cn(
                    "flex min-h-16 w-full items-center gap-3 rounded-xl border-2 px-3 text-left transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none",
                    on
                      ? "border-brass bg-brass/20"
                      : "border-brass/30 bg-felt-dark/60 hover:border-brass/70 hover:bg-felt-light/40",
                  )}
                >
                  <Avatar size="lg" className="size-11">
                    <AvatarFallback
                      className={cn(
                        "font-display text-base font-bold",
                        on ? "bg-brass text-felt-dark" : "bg-felt-light text-cream",
                      )}
                    >
                      {initials(p.name)}
                    </AvatarFallback>
                  </Avatar>
                  <span className="min-w-0 flex-1">
                    <span className="block text-lg font-semibold break-words">{p.name}</span>
                    <span className="block text-sm text-muted-foreground tabular-nums">
                      #{p.position} on the ladder
                    </span>
                  </span>
                  <span
                    aria-hidden
                    className={cn(
                      "flex size-7 shrink-0 items-center justify-center rounded-full border-2",
                      on ? "border-brass bg-brass text-felt-dark" : "border-brass/40",
                    )}
                  >
                    {on && <Check className="size-4" />}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {/* Sticky send bar: sits above the mobile tab bar, at the bottom of the screen on desktop. */}
      <div className="sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 -mx-4 mt-2 border-t border-brass/30 bg-felt-dark/95 px-4 py-3 backdrop-blur md:bottom-0">
        <Button type="submit" size="lg" disabled={!chosen || pending} className={bigButton}>
          {pending ? <Loader2 aria-hidden className="animate-spin" /> : <Send aria-hidden />}
          {pending
            ? "Sending…"
            : chosen
              ? `Send invite to ${chosen.name}`
              : "Pick who you're playing"}
        </Button>
      </div>
    </form>
  );
}
