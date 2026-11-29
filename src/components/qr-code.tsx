import { cn } from "@/lib/utils";
import { qrSvg } from "./qr-svg";

/**
 * A scannable QR code, rendered on the server (no client-side QR code). The
 * SVG scales to the box; `size` is the width/height in px. `fluid` fills the
 * container's width instead (square, quiet zone kept), for the bar TV and phones.
 */
export async function QrCode({
  value,
  label,
  size = 260,
  fluid = false,
  className,
}: {
  value: string;
  label: string;
  size?: number;
  fluid?: boolean;
  className?: string;
}) {
  const svg = await qrSvg(value);
  return (
    <div
      role="img"
      aria-label={label}
      className={cn(
        "rounded-xl bg-[#fffdf5] p-3 shadow-lg print:shadow-none [&>svg]:block [&>svg]:h-full [&>svg]:w-full",
        fluid && "aspect-square w-full",
        className,
      )}
      style={fluid ? undefined : { width: size, height: size }}
      // The SVG comes from the qrcode library, not from user input.
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
