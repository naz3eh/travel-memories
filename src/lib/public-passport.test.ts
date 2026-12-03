import { describe, expect, it } from "vitest";
import { publicStampImageUrl, toPublicPassport } from "./public-passport";

const supabase = "https://project.supabase.co";

describe("public passport", () => {
  it("shapes the RPC payload as a read-only passport without owner ids or memories", () => {
    const passport = toPublicPassport({
      profile: { username: "alex_a", display_name: "Alex", home_country_code: "US", bio: null, cover_color: "navy",
        visibility: "public", count_territories: false, hide_exact_dates: true, preferred_album_view: "passport" },
      visitedCountries: [{ country_code: "JP", status: "visited", visit_year: 2025 }],
      stamps: [{ id: "s1", country_code: "JP", kind: "real", redacted_image_url: "owner-uuid/s1.png", stamped_date: null, year_only: 2025 }],
      legs: [{ id: "l1", origin_code: "SFO", destination_code: "NRT", departure_date: "2025-01-01" }],
      landBorders: [],
      scoreContext: { countedMemories: 2, memoryYears: {}, memoryDaysByYear: {}, borderYears: {} },
    }, supabase)!;

    expect(passport.profile).toMatchObject({ id: "", username: "alex_a", displayName: "Alex", bio: "", hideExactDates: true });
    expect(passport.memories).toEqual([]);
    expect(passport.visitedCountries).toEqual([{ countryCode: "JP", status: "visited", visitYear: 2025 }]);
    expect(passport.stamps[0]).toMatchObject({
      countryCode: "JP", portOfEntry: "", yearOnly: 2025,
      redactedImageUrl: `${supabase}/storage/v1/object/public/stamps-redacted/owner-uuid/s1.png`,
    });
    expect(passport.legs[0]).toMatchObject({ originCode: "SFO", destinationCode: "NRT" });
    expect(passport.scoreContext?.countedMemories).toBe(2);
    expect(JSON.stringify(passport)).not.toContain("email");
  });

  it("returns null for a missing or private profile", () => {
    expect(toPublicPassport(null, supabase)).toBeNull();
    expect(toPublicPassport({ profile: {} }, supabase)).toBeNull();
  });

  it("leaves static and absolute stamp images untouched", () => {
    expect(publicStampImageUrl("/assets/stamps/01.svg", supabase)).toBe("/assets/stamps/01.svg");
    expect(publicStampImageUrl("https://cdn.test/a.png", supabase)).toBe("https://cdn.test/a.png");
    expect(publicStampImageUrl(undefined, supabase)).toBeUndefined();
  });
});
