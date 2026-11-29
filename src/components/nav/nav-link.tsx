"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";
import { isActivePath } from "./active-path";

/** Link that marks itself with aria-current="page" and `activeClassName` on its own route. */
export function NavLink({
  href,
  exact,
  className,
  activeClassName,
  ...props
}: Omit<ComponentProps<typeof Link>, "href"> & {
  href: string;
  exact?: boolean;
  activeClassName?: string;
}) {
  const active = isActivePath(usePathname(), href, exact);
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(className, active && activeClassName)}
      {...props}
    />
  );
}
