import { qrSvg } from "./qr-svg";

/**
 * A scannable QR code, rendered on the server (no client-side QR code). The
 * SVG scales to the box; `size` is the minimum width/height in px.
 */
export async function QrCode({
  value,
  label,
  size = 260,
}: {
  value: string;
  label: string;
  size?: number;
}) {
  const svg = await qrSvg(value);
  return (
    <div
      role="img"
      aria-label={label}
      className="rounded-xl bg-[#fffdf5] p-3 shadow-lg print:shadow-none [&>svg]:block [&>svg]:h-full [&>svg]:w-full"
      style={{ width: size, height: size }}
      // The SVG comes from the qrcode library, not from user input.
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
