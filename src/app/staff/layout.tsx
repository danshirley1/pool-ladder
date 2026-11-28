import Link from "next/link";
import { staffPageGuard } from "./guard";

export default async function StaffLayout({ children }: { children: React.ReactNode }) {
  await staffPageGuard();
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
          </nav>
        </div>
      </div>
      {children}
    </>
  );
}
