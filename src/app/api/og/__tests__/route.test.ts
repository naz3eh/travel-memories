import { describe, expect, it } from "vitest";
import { GET } from "../route";

const pngSize = (buf: Buffer) => ({ width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) });

describe("/api/og share cards", () => {
  it("does not retain real-user percentile cards as immutable snapshots", async () => {
    const response = await GET(new Request("http://localhost/api/og?username=qa_real_person&countries=0"));
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(pngSize(Buffer.from(await response.arrayBuffer()))).toEqual({ width: 1600, height: 900 });
  }, 30000);
  it.each([
    ["og", 1600, 900],
    ["square", 1600, 1600],
    ["story", 1080, 1920],
  ])("renders %s at %ix%i", async (format, width, height) => {
    const res = await GET(new Request(`http://localhost/api/og?username=demo&format=${format}`));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/png");
    const buf = Buffer.from(await res.arrayBuffer());
    expect(pngSize(buf)).toEqual({ width, height });
  }, 30000);
  it.each(["og", "square", "story"])("renders a distinct moonlit %s card", async format => {
    const [day, night] = await Promise.all(["day", "night"].map(theme => GET(new Request(`http://localhost/api/og?username=demo&format=${format}&theme=${theme}`)).then(async response => Buffer.from(await response.arrayBuffer()))));
    expect(pngSize(night)).toEqual(pngSize(day));
    expect(night.equals(day)).toBe(false);
  }, 30000);
});
