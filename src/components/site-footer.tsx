"use client";

import { usePathname } from "next/navigation";
import { LegalLinks } from "@/components/legal-links";
import { hidesTabBar } from "@/components/nav/active-path";

/** Quiet footer with the legal links. Off on the full-screen pages (/bar, /play/print) and in print. */
export function SiteFooter() {
  const pathname = usePathname();
  if (hidesTabBar(pathname)) return null;
  return (
    // Below md, clear the fixed tab bar when it's showing.
    <footer className="mx-auto w-full max-w-5xl 2xl:max-w-7xl px-4 pt-2 pb-6 max-md:[body:has([data-tab-bar])_&]:pb-[calc(4.5rem+env(safe-area-inset-bottom))] print:hidden">
      <LegalLinks pathname={pathname} className="justify-center border-t border-brass/20 pt-4" />
    </footer>
  );
}
