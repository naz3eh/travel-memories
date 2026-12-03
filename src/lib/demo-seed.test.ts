import { describe, expect, it } from "vitest";
import seed from "./demo-passports.json";
import { DEMO_PROFILES } from "./demo-data";

describe("lightweight provider seed",()=>{
  it("preserves all demo passports without a client airport-catalog dependency",()=>{
    expect(seed).toEqual(JSON.parse(JSON.stringify(DEMO_PROFILES)));
  });
});
