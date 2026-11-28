/**
 * A scannable link, rendered on the server.
 *
 * PENDING (OPEN_QUESTIONS #12): the `qrcode` package isn't installed yet, so
 * this shows the link as large text on the QR panel. Once Dan runs
 * `npm install qrcode && npm install -D @types/qrcode`, replace the body with:
 *
 *   const svg = await QRCode.toString(value, {
 *     type: "svg", margin: 2, errorCorrectionLevel: "M",
 *     color: { dark: "#0b3d2e", light: "#fffdf5" },
 *   });
 *   return <div role="img" aria-label={label} ... dangerouslySetInnerHTML={{ __html: svg }} />;
 *
 * (trusted library output). Callers don't change.
 */
export async function QrCode({
  value,
  label,
  size = 260,
}: {
  value: string;
  label: string;
  /** Minimum width/height in px of the code. */
  size?: number;
}) {
  return (
    <div
      role="img"
      aria-label={label}
      className="flex flex-col items-center justify-center gap-2 rounded-xl bg-[#fffdf5] p-4 text-center text-[#0b3d2e] shadow-lg print:shadow-none"
      style={{ minWidth: size, minHeight: size }}
    >
      <span className="text-xs font-semibold tracking-wide uppercase opacity-70">
        QR image coming soon. Open this link:
      </span>
      <span className="font-mono text-lg leading-snug font-bold break-all">
        {value.replace(/^https?:\/\//, "")}
      </span>
    </div>
  );
}
