import Link from "next/link";
import { cn } from "@/lib/utils";

export const LEGAL_LINKS = [
  { href: "/terms", label: "Terms of use" },
  { href: "/privacy", label: "Privacy policy" },
] as const;

/** Quiet inline links to the Terms of use and Privacy policy. */
export function LegalLinks({
  className,
  pathname,
}: {
  className?: string;
  pathname?: string | null;
}) {
  return (
    <nav aria-label="Legal" className={cn("flex flex-wrap gap-x-4 gap-y-1 text-sm", className)}>
      {LEGAL_LINKS.map((l) => (
        <Link
          key={l.href}
          href={l.href}
          aria-current={pathname === l.href ? "page" : undefined}
          className="text-cream/65 underline-offset-4 hover:text-brass hover:underline aria-[current=page]:text-brass"
        >
          {l.label}
        </Link>
      ))}
    </nav>
  );
}
