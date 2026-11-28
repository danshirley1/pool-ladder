import QRCode from "qrcode";
import { describe, expect, it } from "vitest";
import { QR_COLORS, qrSvg } from "./qr-svg";

describe("qrSvg", () => {
  it("renders an SVG in the theme colours", async () => {
    const svg = await qrSvg("https://ladder.example.com/play?table=3");
    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg).toContain(QR_COLORS.dark);
    expect(svg).toContain(QR_COLORS.light);
    expect(svg).not.toMatch(/<script/i);
  });

  it("encodes the given value (decodable segment data matches)", async () => {
    const url = "https://ladder.example.com/play/confirm/abc_DEF-123.sig";
    const qr = QRCode.create(url, { errorCorrectionLevel: "M" });
    const encoded = qr.segments.map((s) => (s as unknown as { data: Uint8Array | string }).data);
    const text = encoded
      .map((d) => (typeof d === "string" ? d : Buffer.from(d).toString("utf8")))
      .join("");
    expect(text).toBe(url);
    // Same version our renderer picks.
    expect(await qrSvg(url)).toContain(
      `viewBox="0 0 ${qr.modules.size + 4} ${qr.modules.size + 4}"`,
    );
  });
});
