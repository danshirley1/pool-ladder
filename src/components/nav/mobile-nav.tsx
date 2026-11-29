"use client";

import { House, LayoutList, Menu, Play, Trophy } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { logout } from "@/app/auth/logout/actions";
import { LegalLinks } from "@/components/legal-links";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { hidesTabBar, isActivePath } from "./active-path";

export type NavState = {
  email: string | null;
  onLadder: boolean;
  waiting: number;
  challenged: number;
  isStaff: boolean;
};

const sheetLink =
  "flex min-h-12 items-center justify-between rounded-lg px-3 text-base text-cream hover:bg-felt-light/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none aria-[current=page]:bg-felt-light aria-[current=page]:text-brass";

function CountBadge({ count, label }: { count: number; label: string }) {
  if (count <= 0) return null;
  return (
    <Badge className="h-5 min-w-5 px-1.5 font-bold">
      {count}
      <span className="sr-only"> {label}</span>
    </Badge>
  );
}

/** Hamburger + Sheet with every link (below md). */
export function MobileMenu({ email, onLadder, waiting, challenged, isStaff }: NavState) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const close = () => setOpen(false);
  const item = (href: string, label: string, extra?: React.ReactNode) => (
    <Link
      key={href}
      href={href}
      onClick={close}
      aria-current={isActivePath(pathname, href) ? "page" : undefined}
      className={sheetLink}
    >
      {label}
      {extra}
    </Link>
  );

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Menu" className="md:hidden">
          <Menu className="size-6" />
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="w-[85vw] max-w-xs border-brass/40 bg-felt-dark">
        <SheetHeader>
          <SheetTitle className="font-display text-xl tracking-wide text-brass">Menu</SheetTitle>
          <SheetDescription className="truncate text-muted-foreground">
            {email ?? "Hove Park Tavern Ladder"}
          </SheetDescription>
        </SheetHeader>
        <nav aria-label="Main" className="flex flex-col gap-1 overflow-y-auto px-4">
          <Link
            href="/"
            onClick={close}
            aria-current={isActivePath(pathname, "/", true) ? "page" : undefined}
            className={sheetLink}
          >
            <span className="inline-flex items-center gap-2">
              <House aria-hidden className="size-5" />
              Home
            </span>
          </Link>
          {/* Logged out: no names anywhere, so no Board, Results or Prizes. */}
          {email && item("/board", "Board")}
          {email && onLadder && (
            <>
              {item("/play", "Play")}
              {item(
                "/matches",
                "Matches",
                <CountBadge count={waiting + challenged} label="waiting for you" />,
              )}
              {item("/report", "Report a result")}
            </>
          )}
          {email && item("/results", "Results")}
          {email && item("/prizes", "Prizes")}
          {item("/how-it-works", "How it works")}
          {email && isStaff && item("/staff", "Staff")}
        </nav>
        <Separator className="mx-4 w-auto bg-brass/30" />
        <div className="flex flex-col gap-2 px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {!email && (
            <>
              <Button asChild size="lg">
                <Link href="/join" onClick={close}>
                  Join the ladder
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link href="/login" onClick={close}>
                  Log in
                </Link>
              </Button>
            </>
          )}
          {email && !onLadder && (
            <Button asChild size="lg">
              <Link href="/join" onClick={close}>
                Join the ladder
              </Link>
            </Button>
          )}
          {email && (
            <form action={logout}>
              <Button type="submit" variant="outline" size="lg" className="w-full">
                Log out
              </Button>
            </form>
          )}
          <div onClick={close}>
            <LegalLinks pathname={pathname} className="pt-2" />
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

const tab =
  "relative flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-xs text-cream/75 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset aria-[current=page]:text-brass";

function TabBadge({ count, label }: { count: number; label: string }) {
  if (count <= 0) return null;
  return (
    <span className="absolute top-1.5 left-1/2 ml-2 min-w-4 rounded-full bg-brass px-1 text-center text-[0.65rem] leading-4 font-bold text-felt-dark">
      {count}
      <span className="sr-only"> {label}</span>
    </span>
  );
}

/** Fixed bottom tab bar for signed-in ladder players (below md). `waiting`: results plus challenges waiting on me. */
export function MobileTabBar({ waiting }: { waiting: number }) {
  const pathname = usePathname();
  if (hidesTabBar(pathname)) return null;
  const current = (href: string) => (isActivePath(pathname, href) ? "page" : undefined);

  return (
    <nav
      aria-label="Quick links"
      data-tab-bar
      className="fixed inset-x-0 bottom-0 z-40 border-t border-brass/40 bg-felt-dark/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden print:hidden"
    >
      <div className="mx-auto flex max-w-md items-stretch">
        <Link href="/board" aria-current={current("/board")} className={tab}>
          <LayoutList aria-hidden className="size-5" />
          Board
        </Link>
        <Link href="/matches" aria-current={current("/matches")} className={tab}>
          <Trophy aria-hidden className="size-5" />
          Matches
          <TabBadge count={waiting} label="waiting for you" />
        </Link>
        <Link
          href="/play"
          aria-current={current("/play")}
          className={cn(tab, "text-brass aria-[current=page]:text-cream")}
        >
          <span className="-mt-6 flex size-14 items-center justify-center rounded-full border-4 border-felt-dark bg-brass text-felt-dark shadow-lg">
            <Play aria-hidden className="size-6 fill-current" />
          </span>
          Play
        </Link>
      </div>
    </nav>
  );
}
