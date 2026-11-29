"use client";

import { usePathname } from "next/navigation";
import { hidesTabBar } from "@/components/nav/active-path";

/** Pocket centres sit just inside the rail's inner edge; `--pocket-edge` is set in globals.css. */
const E = "var(--pocket-edge)";
const MID = "calc(50% - var(--pocket) / 2)";
const POCKETS: React.CSSProperties[] = [
  { left: E, top: E },
  { left: MID, top: E },
  { right: E, top: E },
  { left: E, bottom: E },
  { left: MID, bottom: E },
  { right: E, bottom: E },
];

/**
 * Desktop-only pool-table cushion around the viewport: a rail on all four sides and six pockets
 * (four corners plus the middle of the long top and bottom edges). Purely decorative: click-through,
 * hidden from assistive tech, below md and in print, and off on the full-screen pages (/bar and
 * /play/print, the same pages that hide the tab bar). globals.css insets the page by the rail width
 * when this is present, so nothing sits underneath it.
 */
export function TableRail() {
  if (hidesTabBar(usePathname())) return null;
  return (
    <div
      aria-hidden="true"
      data-table-rail
      className="table-rail pointer-events-none fixed inset-0 z-[45] hidden md:block print:hidden"
    >
      <div className="table-rail__cushion absolute inset-x-0 top-0 h-(--rail)" />
      <div className="table-rail__cushion absolute inset-x-0 bottom-0 h-(--rail)" />
      <div className="table-rail__cushion absolute inset-y-0 left-0 w-(--rail)" />
      <div className="table-rail__cushion absolute inset-y-0 right-0 w-(--rail)" />
      {POCKETS.map((style, i) => (
        <div key={i} className="table-rail__pocket absolute" style={style} />
      ))}
    </div>
  );
}
