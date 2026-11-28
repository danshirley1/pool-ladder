import QRCode from "qrcode";

/** Dark green on cream: high contrast for phone cameras, matches the felt theme. */
export const QR_COLORS = { dark: "#0b3d2e", light: "#fffdf5" } as const;

/** The QR code for `value` as an SVG string (trusted library output). */
export function qrSvg(value: string): Promise<string> {
  return QRCode.toString(value, {
    type: "svg",
    margin: 2,
    errorCorrectionLevel: "M",
    color: QR_COLORS,
  });
}
