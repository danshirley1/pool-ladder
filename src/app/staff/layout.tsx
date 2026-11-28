import Link from "next/link";
import { staffLayoutGate } from "./guard";

export default async function StaffLayout({ children }: { children: React.ReactNode }) {
  // Logged out: render nothing staff-ish; the page redirects to login with its own path.
  if (!(await staffLayoutGate())) return children;
  return (
    <>
      <div className="bg-brass text-felt-dark">
        <div className="mx-auto flex max-w-3xl items-center gap-4 px-4 py-1.5 text-sm font-semibold">
          <span className="tracking-wide uppercase">Staff</span>
          <nav aria-label="Staff" className="flex gap-3 font-medium">
            <Link href="/staff" className="hover:underline">
              Home
            </Link>
            <Link href="/staff/players" className="hover:underline">
              Players
            </Link>
            <Link href="/staff/results" className="hover:underline">
              Results
            </Link>
          </nav>
        </div>
      </div>
      {children}
    </>
  );
}
