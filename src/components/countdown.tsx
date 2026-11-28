"use client";

import { useEffect, useRef, useState } from "react";

/** "09:58" from milliseconds left (never negative). */
export function formatMmSs(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/**
 * Big MM:SS countdown to `expiresAt`, corrected for phone clock skew using the
 * server's `serverNow`. Screen readers hear it only at 1:00, 0:30 and expiry.
 */
export function Countdown({
  expiresAt,
  serverNow,
  onExpire,
  className = "",
}: {
  expiresAt: number;
  serverNow: number;
  onExpire?: () => void;
  className?: string;
}) {
  // Server time minus local time at first render.
  const skew = useRef<number | null>(null);
  if (skew.current === null) skew.current = serverNow - Date.now();
  const left = () => expiresAt - (Date.now() + (skew.current ?? 0));

  const [ms, setMs] = useState(left);
  const [announce, setAnnounce] = useState("");
  const announced = useRef(new Set<string>());
  const expired = useRef(false);

  useEffect(() => {
    const tick = () => {
      const remaining = left();
      setMs(remaining);
      const say = (key: string, text: string) => {
        if (!announced.current.has(key)) {
          announced.current.add(key);
          setAnnounce(text);
        }
      };
      if (remaining <= 60_000 && remaining > 30_000) say("60", "One minute left");
      if (remaining <= 30_000 && remaining > 0) say("30", "Thirty seconds left");
      if (remaining <= 0 && !expired.current) {
        expired.current = true;
        say("0", "Time's up");
        onExpire?.();
      }
    };
    tick();
    const t = setInterval(tick, 500);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expiresAt]);

  return (
    <>
      <span
        aria-hidden="true"
        className={`font-mono font-bold tabular-nums ${ms <= 60_000 ? "text-amber-300" : ""} ${className}`}
      >
        {formatMmSs(ms)}
      </span>
      <span className="sr-only" aria-live="polite">
        {announce}
      </span>
    </>
  );
}
