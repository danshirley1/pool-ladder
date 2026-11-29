"use client";

import { NavLink } from "./nav-link";

const pill =
  "rounded-full px-3 py-1.5 text-sm font-medium text-cream/80 transition-colors hover:bg-felt-light/60 hover:text-cream focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none aria-[current=page]:bg-brass aria-[current=page]:text-felt-dark";

/** Staff sub-nav: pill links with an active state. Users only for super admins. */
export function StaffNav({ showUsers = false }: { showUsers?: boolean }) {
  return (
    <nav aria-label="Staff" className="flex flex-wrap gap-1.5">
      <NavLink href="/staff" exact className={pill}>
        Home
      </NavLink>
      <NavLink href="/staff/players" className={pill}>
        Players
      </NavLink>
      <NavLink href="/staff/results" className={pill}>
        Results
      </NavLink>
      {showUsers && (
        <NavLink href="/staff/users" className={pill}>
          Users
        </NavLink>
      )}
    </nav>
  );
}
