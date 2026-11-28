"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { paginate, splitColumns, updatedAtText, type BarData } from "@/server/ladder/bar";

const POLL_MS = 30_000;
const PAGE_MS = 15_000;
const SHIFT_MS = 60_000;
/** Small offsets cycled every minute to avoid burn-in on the TV. */
const SHIFTS = [
  [0, 0],
  [6, 4],
  [-5, 6],
  [4, -5],
  [-6, -3],
] as const;

async function fetchBar(): Promise<BarData> {
  const res = await fetch("/api/bar", { cache: "no-store" });
  if (!res.ok) throw new Error("bar data failed");
  return res.json();
}

export function BarView({
  initial,
  loadedAt,
  playQr,
}: {
  initial: BarData;
  loadedAt: number;
  /** Server-rendered "Scan to play" QR (never part of /api/bar). */
  playQr?: React.ReactNode;
}) {
  const query = useQuery({
    queryKey: ["bar"],
    queryFn: fetchBar,
    initialData: initial,
    initialDataUpdatedAt: loadedAt,
    staleTime: POLL_MS,
    refetchInterval: POLL_MS,
    refetchIntervalInBackground: true,
  });
  const data = query.data;

  const pages = paginate(data.ladder);
  const [page, setPage] = useState(0);
  const [shift, setShift] = useState(0);

  useEffect(() => {
    if (pages.length < 2) return;
    const t = setInterval(() => setPage((p) => (p + 1) % pages.length), PAGE_MS);
    return () => clearInterval(t);
  }, [pages.length]);
  useEffect(() => {
    const t = setInterval(() => setShift((s) => (s + 1) % SHIFTS.length), SHIFT_MS);
    return () => clearInterval(t);
  }, []);

  const current = pages[Math.min(page, pages.length - 1)] ?? [];
  const columns = splitColumns(current);
  const [dx, dy] = SHIFTS[shift]!;

  return (
    <div
      className="felt fixed inset-0 z-50 overflow-hidden bg-felt text-cream"
      style={{ cursor: "none" }}
    >
      <div
        className="flex h-full flex-col gap-[2vh] p-[3vh] transition-transform duration-[2000ms]"
        style={{ transform: `translate(${dx}px, ${dy}px)` }}
      >
        <header className="flex items-baseline justify-between">
          <h1 className="text-[5vh] leading-none font-bold tracking-wide text-brass uppercase">
            Hove Park Tavern Ladder
          </h1>
          <p className="text-[2.2vh] text-cream/70">
            Updated {updatedAtText(query.dataUpdatedAt)}
            {query.isError ? " · reconnecting…" : ""}
          </p>
        </header>

        <div className="grid min-h-0 flex-1 grid-cols-[3fr_2fr] gap-[3vh]">
          <section
            aria-label="The ladder"
            className="min-h-0 rounded-xl border-2 border-brass/50 bg-felt-dark/50 p-[2vh]"
          >
            <div className="flex items-baseline justify-between">
              <h2 className="text-[3.2vh] font-semibold text-brass">The board</h2>
              {pages.length > 1 && (
                <p className="text-[2vh] text-cream/60">
                  Page {page + 1} of {pages.length}
                </p>
              )}
            </div>
            {data.ladder.length === 0 ? (
              <p className="mt-[2vh] text-[3vh] text-cream/70">Nobody on the ladder yet.</p>
            ) : (
              <div
                className={`mt-[1.5vh] grid gap-x-[3vh] ${columns.length > 1 ? "grid-cols-2" : "grid-cols-1"}`}
              >
                {columns.map((col, i) => (
                  <ol key={i} className="space-y-[0.6vh]">
                    {col.map((r) => (
                      <li
                        key={r.playerId}
                        className={`flex items-baseline gap-[1.5vh] border-b border-cream/10 pb-[0.4vh] ${
                          columns.length > 1 ? "text-[2.6vh]" : "text-[3.2vh]"
                        } ${r.position === 1 ? "font-bold text-brass" : ""}`}
                      >
                        <span className="w-[5vh] text-right tabular-nums text-brass">
                          {r.position}
                        </span>
                        <span className="truncate">{r.name}</span>
                      </li>
                    ))}
                  </ol>
                ))}
              </div>
            )}
          </section>

          <div className="flex min-h-0 flex-col gap-[3vh]">
            <section
              aria-label="Open challenges"
              className="rounded-xl border-2 border-brass/40 bg-felt-dark/50 p-[2vh]"
            >
              <h2 className="text-[3vh] font-semibold text-brass">Open challenges</h2>
              {data.challenges.length === 0 ? (
                <p className="mt-[1vh] text-[2.4vh] text-cream/60">No open challenges.</p>
              ) : (
                <ul className="mt-[1vh] space-y-[0.8vh] text-[2.4vh]">
                  {data.challenges.map((c) => (
                    <li key={c.id} className="flex justify-between gap-[2vh]">
                      <span className="truncate">
                        {c.challenger} <span className="text-brass">→</span> {c.opponent}
                      </span>
                      <span className={c.daysLeft === "overdue" ? "text-red-200" : "text-cream/70"}>
                        {c.daysLeft}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section
              aria-label="Latest results"
              className="rounded-xl border-2 border-brass/40 bg-felt-dark/50 p-[2vh]"
            >
              <h2 className="text-[3vh] font-semibold text-brass">Latest results</h2>
              {data.results.length === 0 ? (
                <p className="mt-[1vh] text-[2.4vh] text-cream/60">No results yet.</p>
              ) : (
                <ul className="mt-[1vh] space-y-[0.8vh] text-[2.4vh]">
                  {data.results.map((r) => (
                    <li key={r.id} className="flex justify-between gap-[2vh]">
                      <span className="truncate">
                        <span className="font-semibold text-brass">{r.winner}</span>{" "}
                        <span className="tabular-nums">{r.score}</span> {r.loser}
                      </span>
                      <span className="text-cream/60">{r.playedOn}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>

        <footer
          aria-label="Prize leaders"
          className={`grid gap-[3vh] ${playQr ? "grid-cols-[1fr_1fr_1fr_auto]" : "grid-cols-3"}`}
        >
          {data.prizes.map((p) => (
            <div
              key={p.title}
              className="rounded-xl border-2 border-brass/60 bg-brass/10 px-[2vh] py-[1.5vh]"
            >
              <p className="text-[2vh] tracking-wide text-brass uppercase">
                {p.title}
                {data.provisional ? " · provisional" : ""}
              </p>
              <p className="truncate text-[3vh] font-bold">{p.leader ?? "—"}</p>
            </div>
          ))}
          {playQr && (
            <div className="row-span-1 flex items-center gap-[1.5vh] rounded-xl border-2 border-brass bg-felt-dark/70 p-[1vh]">
              <div className="h-[13vh] w-[13vh] overflow-hidden [&>div]:!h-full [&>div]:!min-h-0 [&>div]:!w-full [&>div]:!min-w-0 [&>div]:!p-[0.5vh]">
                {playQr}
              </div>
              <p className="w-[14vh] text-[2.4vh] leading-tight font-bold text-brass">
                Scan to play
              </p>
            </div>
          )}
        </footer>
      </div>
    </div>
  );
}
