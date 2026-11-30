import { describe, expect, it } from "vitest";
import { GET } from "../route";

const pngSize = (buf: Buffer) => ({ width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) });

describe("/api/og share cards", () => {
  it.each([
    ["og", 1200, 630],
    ["square", 1080, 1080],
    ["story", 1080, 1920],
  ])("renders %s at %ix%i", async (format, width, height) => {
    const res = await GET(new Request(`http://localhost/api/og?username=demo&format=${format}`));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/png");
    const buf = Buffer.from(await res.arrayBuffer());
    expect(pngSize(buf)).toEqual({ width, height });
  }, 30000);
});
