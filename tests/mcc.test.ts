import { describe, it, expect } from "vitest";
import { suggestAccount, MCCMapper, SKR04 } from "../src/index.js";
import mccData from "../src/data/mcc_skr_mapping.json";

describe("suggestAccount() — basic lookup", () => {
  it("returns a suggestion for a known MCC", () => {
    const suggestion = suggestAccount("5812");
    expect(suggestion).toBeDefined();
    expect(suggestion?.mcc).toBe("5812");
    expect(suggestion?.primary.konto).toBeTruthy();
    expect(suggestion?.primary.confidence).toMatch(/^(high|medium|low)$/);
  });

  it("returns undefined for unknown MCC", () => {
    expect(suggestAccount("9999")).toBeUndefined();
    expect(suggestAccount("0000")).toBeUndefined();
    expect(suggestAccount("")).toBeUndefined();
  });

  it("includes mcc_name and category", () => {
    const suggestion = suggestAccount("5812");
    expect(suggestion?.mcc_name).toBeTruthy();
    expect(suggestion?.category).toBeTruthy();
  });

  it("includes needs_beleg and ust_abzug booleans", () => {
    const suggestion = suggestAccount("5812");
    expect(typeof suggestion?.needs_beleg).toBe("boolean");
    expect(typeof suggestion?.ust_abzug).toBe("boolean");
  });
});

describe("suggestAccount() — MCC range expansion", () => {
  it("resolves an MCC within the airline range (3000-3350)", () => {
    const first = suggestAccount("3000");
    const middle = suggestAccount("3175");
    const last = suggestAccount("3350");

    expect(first).toBeDefined();
    expect(middle).toBeDefined();
    expect(last).toBeDefined();

    // All should point to the same airline category
    expect(first?.category).toBe(middle?.category);
    expect(middle?.category).toBe(last?.category);
  });

  it("resolves an MCC within the hotel range (3351-3500)", () => {
    const suggestion = suggestAccount("3400");
    expect(suggestion).toBeDefined();
    expect(suggestion?.mcc_name).toContain("Hotel");
  });

  it("resolves an MCC within the car rental range (3501-3999)", () => {
    const suggestion = suggestAccount("3750");
    expect(suggestion).toBeDefined();
    expect(suggestion?.mcc_name).toContain("Car Rental");
  });

  it("boundary: first code in airline range", () => {
    expect(suggestAccount("3000")).toBeDefined();
  });

  it("boundary: last code in airline range", () => {
    expect(suggestAccount("3350")).toBeDefined();
  });

  it("boundary: 3351 is hotel range, not airline", () => {
    const airline = suggestAccount("3350");
    const hotel = suggestAccount("3351");
    expect(airline).toBeDefined();
    expect(hotel).toBeDefined();
    expect(airline?.category).not.toBe(hotel?.category);
  });
});

describe("suggestAccount() — alternatives", () => {
  it("returns alternatives when present", () => {
    // MCC 5812 is restaurant — should have alternatives for business meal vs. private
    const suggestion = suggestAccount("5812");
    expect(Array.isArray(suggestion?.alternatives)).toBe(true);
  });

  it("alternatives have konto and condition", () => {
    // Find any MCC that has alternatives
    const mapper = new MCCMapper(mccData as any);
    // Try a few known MCCs with alternatives
    const suggestion = mapper.suggestAccount("4511"); // Airlines
    if (suggestion && suggestion.alternatives.length > 0) {
      expect(suggestion.alternatives[0].konto).toBeTruthy();
      expect(suggestion.alternatives[0].condition).toBeTruthy();
    }
  });
});

describe("suggestAccount() — SKR04 path", () => {
  it("returns SKR04 primary when skr='SKR04'", () => {
    const skr03 = suggestAccount("5812", "SKR03");
    const skr04 = suggestAccount("5812", "SKR04");

    expect(skr03).toBeDefined();
    expect(skr04).toBeDefined();
    expect(skr04?.primary.konto).not.toBe(skr03?.primary.konto);
  });

  it.each(["5817", "5818"])("does not suggest an absent SKR04 account for MCC %s", (mcc) => {
    expect(suggestAccount(mcc, "SKR04")).toBeUndefined();
  });

  it("preserves every existing SKR04 suggestion and withholds only missing accounts", () => {
    const raw = new MCCMapper(mccData as any);
    for (let code = 0; code < 10000; code++) {
      const mcc = code.toString().padStart(4, "0");
      const original = raw.suggestAccount(mcc, "SKR04");
      const expected = original && SKR04.exists(original.primary.konto)
        ? original
        : undefined;
      expect(suggestAccount(mcc, "SKR04"), mcc).toEqual(expected);
      expect(suggestAccount(mcc), mcc).toEqual(raw.suggestAccount(mcc));
    }
  });

  it("SKR04 alternatives is always empty in v0.1", () => {
    const suggestion = suggestAccount("5812", "SKR04");
    expect(suggestion?.alternatives).toHaveLength(0);
  });

  it("SKR04 primary name is null in v0.1", () => {
    const suggestion = suggestAccount("5812", "SKR04");
    expect(suggestion?.primary.name).toBeNull();
  });

  it("returns undefined for unknown MCC in SKR04 path", () => {
    expect(suggestAccount("9999", "SKR04")).toBeUndefined();
  });
});

describe("suggestAccount() — digital goods MCCs (5815-5818)", () => {
  it("maps MCC 5817 (SaaS) to software account", () => {
    const suggestion = suggestAccount("5817");
    expect(suggestion).toBeDefined();
    expect(suggestion?.mcc_name).toContain("Applications");
    // Should map to 4969 (Software-Nutzungsrechte) or similar
    expect(suggestion?.primary.konto).toBeTruthy();
  });

  it("maps MCC 5815 (digital media)", () => {
    expect(suggestAccount("5815")).toBeDefined();
  });

  it("maps MCC 5816 (games)", () => {
    expect(suggestAccount("5816")).toBeDefined();
  });

  it("maps MCC 5818 (large digital merchant)", () => {
    expect(suggestAccount("5818")).toBeDefined();
  });
});

describe("MCCMapper size", () => {
  it("has significantly more entries than raw mappings due to range expansion", () => {
    const mapper = new MCCMapper(mccData as any);
    // 230 raw mappings, but ranges expand to ~600+ individual codes
    // Range 3000-3350 = 351 codes, 3351-3500 = 150, 3501-3999 = 499
    // That's 1000 extra codes from ranges alone
    expect(mapper.size).toBeGreaterThan(230);
  });
});
