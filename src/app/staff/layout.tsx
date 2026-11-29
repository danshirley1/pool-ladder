import { StaffNav } from "@/components/nav/staff-nav";
import { staffLayoutGate } from "./guard";

export default async function StaffLayout({ children }: { children: React.ReactNode }) {
  // Logged out: render nothing staff-ish; the page redirects to login with its own path.
  if (!(await staffLayoutGate())) return children;
  return (
    <>
      <div className="border-b border-brass/30 bg-felt-dark/60">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2">
          <span className="font-display text-sm font-bold tracking-widest text-brass uppercase">
            Staff
          </span>
          <StaffNav />
        </div>
      </div>
      {children}
    </>
  );
}
