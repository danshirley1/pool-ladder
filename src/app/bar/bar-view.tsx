"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { podiumTextClass } from "@/lib/ui/podium";
import { cn } from "@/lib/utils";
import { paginate, splitColumns, updatedAtText, type BarData } from "@/server/ladder/bar";

const POLL_MS = 30_000;

/** One card style for every panel on the TV. */
const panel = "rounded-xl border-2 bg-felt-dark/60 p-[2vh]";
const heading = "font-display text-[3.4vh] leading-none font-bold tracking-wide text-brass";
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
      className="felt fixed inset-0 z-50 overflow-hidden bg-background text-foreground"
      style={{ cursor: "none" }}
    >
      <div
        className="flex h-full flex-col gap-[2vh] p-[3vh] transition-transform duration-[2000ms]"
        style={{ transform: `translate(${dx}px, ${dy}px)` }}
      >
        <header className="flex items-baseline justify-between">
          <h1 className="font-display text-[5.5vh] leading-none font-bold tracking-wide text-brass uppercase">
            Hove Park Tavern Ladder
          </h1>
          <p className="text-[2.2vh] text-muted-foreground">
            Updated {updatedAtText(query.dataUpdatedAt)}
            {query.isError ? " · reconnecting…" : ""}
          </p>
        </header>

        <div className="grid min-h-0 flex-1 grid-cols-[3fr_2fr] gap-[3vh]">
          <section
            aria-label="The ladder"
            className={`${panel} flex min-h-0 flex-col border-brass/50`}
          >
            <div className="flex items-baseline justify-between">
              <h2 className={heading}>The board</h2>
              {pages.length > 1 && (
                <p className="text-[2vh] text-muted-foreground">
                  Page {page + 1} of {pages.length}
                </p>
              )}
            </div>
            {data.ladder.length === 0 ? (
              <p className="mt-[2vh] text-[3vh] text-muted-foreground">Nobody on the ladder yet.</p>
            ) : (
              <div
                className={cn(
                  "mt-[1.5vh] grid min-h-0 flex-1 gap-x-[3vh]",
                  columns.length > 1 ? "grid-cols-2" : "grid-cols-1",
                )}
              >
                {columns.map((col, i) => (
                  // Rows share the panel height (capped), and each row sizes its text from its own
                  // height (container query units), so up to PAGE_SIZE rows fit with no overflow.
                  <ol key={i} className="flex min-h-0 flex-col">
                    {col.map((r) => (
                      <li
                        key={r.playerId}
                        className={cn(
                          "flex max-h-[6.5vh] min-h-0 flex-[1_1_0] items-center gap-[1.5vh] border-b border-cream/10 [container-type:size]",
                          r.position <= 3 && "font-bold",
                        )}
                      >
                        <span
                          className={cn(
                            "w-[6vh] shrink-0 text-right font-display font-bold tabular-nums",
                            columns.length > 1
                              ? "text-[min(3.4vh,78cqh)]"
                              : "text-[min(4.2vh,78cqh)]",
                            // After the size: tailwind-merge drops a leading class that precedes one.
                            "leading-none",
                            podiumTextClass(r.position),
                          )}
                        >
                          {r.position}
                        </span>
                        <span
                          className={cn(
                            "min-w-0 truncate",
                            columns.length > 1
                              ? "text-[min(2.6vh,60cqh)]"
                              : "text-[min(3.2vh,60cqh)]",
                            "leading-tight",
                            r.position === 1 && "text-brass",
                          )}
                        >
                          {r.name}
                        </span>
                      </li>
                    ))}
                  </ol>
                ))}
              </div>
            )}
          </section>

          <div className="flex min-h-0 flex-col gap-[2vh] overflow-hidden">
            <section aria-label="Open challenges" className={`${panel} border-brass/40`}>
              <h2 className={heading}>Open challenges</h2>
              {data.challenges.length === 0 ? (
                <p className="mt-[1vh] text-[2.4vh] text-muted-foreground">No open challenges.</p>
              ) : (
                <ul className="mt-[1vh] space-y-[0.6vh] text-[2.3vh] leading-snug">
                  {data.challenges.map((c) => (
                    <li key={c.id} className="flex justify-between gap-[2vh]">
                      <span className="truncate">
                        {c.challenger} <span className="text-brass">→</span> {c.opponent}
                      </span>
                      <span
                        className={
                          c.daysLeft === "overdue" ? "text-destructive" : "text-muted-foreground"
                        }
                      >
                        {c.daysLeft}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section aria-label="Latest results" className={`${panel} border-brass/40`}>
              <h2 className={heading}>Latest results</h2>
              {data.results.length === 0 ? (
                <p className="mt-[1vh] text-[2.4vh] text-muted-foreground">No results yet.</p>
              ) : (
                <ul className="mt-[1vh] space-y-[0.6vh] text-[2.3vh] leading-snug">
                  {data.results.map((r) => (
                    <li key={r.id} className="flex justify-between gap-[2vh]">
                      <span className="truncate">
                        <span className="font-semibold text-brass">{r.winner}</span>{" "}
                        <span className="font-display font-bold tabular-nums">{r.score}</span>{" "}
                        {r.loser}
                      </span>
                      <span className="shrink-0 text-muted-foreground">{r.playedOn}</span>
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
              className={`${panel} border-brass/60 bg-brass/10 px-[2vh] py-[1.5vh]`}
            >
              <p className="text-[2vh] font-semibold tracking-wide text-brass uppercase">
                {p.title}
                {data.provisional ? " · provisional" : ""}
              </p>
              <p className="truncate font-display text-[3.4vh] leading-tight font-bold">
                {p.leader ?? "—"}
              </p>
            </div>
          ))}
          {playQr && (
            <div className={`${panel} flex items-center gap-[1.5vh] border-brass p-[1vh]`}>
              {/* The QR is rendered `fluid`, so it simply fills this square. */}
              <div className="w-[15vh] shrink-0">{playQr}</div>
              <p className="w-[14vh] font-display text-[2.8vh] leading-tight font-bold text-brass uppercase">
                Scan to play
              </p>
            </div>
          )}
        </footer>
      </div>
    </div>
  );
}
