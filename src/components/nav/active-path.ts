/** True when `href` is the current page or a parent of it ("/" only matches itself). */
export function isActivePath(pathname: string | null, href: string, exact = false): boolean {
  if (!pathname) return false;
  if (href === "/" || exact) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Routes that take over the whole screen: no mobile tab bar there. */
export function hidesTabBar(pathname: string | null): boolean {
  return isActivePath(pathname, "/bar") || isActivePath(pathname, "/play/print");
}
