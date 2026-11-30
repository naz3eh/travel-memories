"""Static integrity checks for the design review package, not production tests."""
import json
import math
from pathlib import Path
import struct
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
for version in ("v1", "v2"):
    review = ROOT / "design" / "reviews" / version
    model = json.loads((review / "scenes.json").read_text())
    scenes = model["scenes"]
    assert len({s["id"] for s in scenes}) == len(scenes), "Duplicate scene IDs"

    def check(node):
        if node.get("src"):
            assert (review / "assets" / node["src"]).is_file(), node["src"]
        for child in node.get("children", []):
            check(child)

    for scene in scenes:
        for node in scene["children"]:
            check(node)
    print(f"{version}: {len(scenes)} unique scenes; assets resolve")

demo = model["demo"]
country_value = 10 + 40 * demo["averageRarity"]
expected = {
    "countries": 10 + demo["nonHome"] * country_value,
    "continents": 25 * demo["continents"],
    "ink": ((demo["stampedCountries"] - demo["verifiedStampedCountries"]) * .5
            + demo["verifiedStampedCountries"] * .75) * country_value,
    "flights": 40 * math.log2(1 + demo["km"] / 40075),
    "borders": 8 * demo["uniqueBorders"],
    "memories": min(100, 2 * demo["memories"]),
}
assert 0 <= demo["verifiedStampedCountries"] <= demo["stampedCountries"] <= demo["countries"]
for part, value in expected.items():
    assert math.isclose(demo["parts"][part], value), (part, value)
assert demo["score"] == round(sum(expected.values())) == 1168
assert 500 <= demo["score"] < 1500 and demo["rank"] == "Business"
assert demo["stampedCountries"] >= 10 and demo["stampedCountries"] / demo["countries"] >= .4
assert len(model["classes"]) == 12
frames = list((review / "exports" / "figma-ready").glob("*.svg"))
assert len(frames) == len(scenes) == 48
for frame in frames:
    ET.parse(frame)
for name, size in (("card-x", (1600, 900)), ("card-story", (1080, 1920))):
    data = (review / "exports" / "share" / f"{name}.png").read_bytes()
    assert data[:8] == b"\x89PNG\r\n\x1a\n"
    assert struct.unpack(">II", data[16:24]) == size
print("V2: formula fixture, tier, Ink Collector eligibility, 48 SVGs and both card sizes pass")
