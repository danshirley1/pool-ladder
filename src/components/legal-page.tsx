import Link from "next/link";
import { FeltPage } from "@/components/felt";
import { LEGAL_LAST_UPDATED, type LegalBlock, type LegalDoc } from "@/lib/content/legal";

function Blocks({ blocks }: { blocks: LegalBlock[] }) {
  return blocks.map((b, i) =>
    typeof b === "string" ? (
      <p key={i}>{b}</p>
    ) : (
      <ul key={i} className="list-disc space-y-1 pl-5 marker:text-brass">
        {b.list.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    ),
  );
}

/** Terms of use / Privacy policy: numbered brass headings, cream body, a link to the other page. */
export function LegalPage({
  title,
  doc,
  other,
}: {
  title: string;
  doc: LegalDoc;
  other: { href: string; label: string };
}) {
  return (
    <FeltPage title={title} intro={`Last updated ${LEGAL_LAST_UPDATED}`} width="lg">
      <div className="space-y-3 text-cream/85">
        <Blocks blocks={doc.intro} />
      </div>
      <ol className="mt-8 space-y-6">
        {doc.sections.map((s, i) => (
          <li key={s.heading}>
            <h2 className="font-display text-xl font-bold tracking-wide text-brass">
              {i + 1}. {s.heading}
            </h2>
            <div className="mt-2 space-y-3 text-cream/85">
              <Blocks blocks={s.blocks} />
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-10 border-t border-brass/30 pt-4 text-sm text-cream/75">
        See also the{" "}
        <Link href={other.href} className="text-brass underline underline-offset-4">
          {other.label}
        </Link>
        .
      </p>
    </FeltPage>
  );
}
