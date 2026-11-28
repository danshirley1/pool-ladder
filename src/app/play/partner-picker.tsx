"use client";

import { useActionState, useMemo, useState } from "react";
import { FormError } from "@/components/felt";
import { createInviteAction, type PlayState } from "./actions";

const initial: PlayState = { error: null };

export type Partner = { playerId: string; name: string; position: number };

export function PartnerPicker({ partners, table }: { partners: Partner[]; table: string | null }) {
  const [state, action, pending] = useActionState(createInviteAction, initial);
  const [q, setQ] = useState("");
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return needle ? partners.filter((p) => p.name.toLowerCase().includes(needle)) : partners;
  }, [q, partners]);

  return (
    <div className="flex flex-col gap-3">
      {partners.length > 6 && (
        <label className="block">
          <span className="sr-only">Search players</span>
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by name…"
            className="block min-h-12 w-full rounded-xl border-2 border-brass/40 bg-felt-dark px-4 text-lg text-cream placeholder:text-cream/40 focus:border-brass focus:outline-none"
          />
        </label>
      )}
      {state.error && <FormError>{state.error}</FormError>}
      {shown.length === 0 ? (
        <p className="text-cream/70">No one matches “{q}”.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {shown.map((p) => (
            <li key={p.playerId}>
              <form action={action}>
                <input type="hidden" name="partnerId" value={p.playerId} />
                {table && <input type="hidden" name="table" value={table} />}
                <button
                  type="submit"
                  disabled={pending}
                  className="flex min-h-16 w-full items-center gap-4 rounded-xl border-2 border-brass/40 bg-felt-dark/60 px-4 text-left hover:border-brass hover:bg-felt-light focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-cream disabled:opacity-60"
                >
                  <span className="w-12 text-right text-xl font-bold text-brass tabular-nums">
                    #{p.position}
                  </span>
                  <span className="flex-1 text-xl font-semibold break-words">{p.name}</span>
                  <span aria-hidden="true" className="text-2xl text-brass">
                    ›
                  </span>
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
