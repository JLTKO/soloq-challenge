import { describe, expect, it } from "vitest";
import { countsForChallenge, isRemake } from "@/lib/domain/filters";

const start = "2026-12-20T17:00:00.000Z";
const end = "2026-12-25T17:00:00.000Z";
const m = (over: Partial<{ queue: number; startMs: number; durationS: number; earlySurrender: boolean }> = {}) => ({
  queue: 420,
  startMs: Date.parse("2026-12-21T20:00:00Z"),
  durationS: 1800,
  earlySurrender: false,
  ...over,
});

describe("filtres période / queue / remake", () => {
  it("garde une game classée solo pendant le challenge", () => expect(countsForChallenge(m(), start, end)).toBe(true));
  it("ignore les autres files (flex 440, normale 400, ARAM 450)", () => {
    for (const queue of [440, 400, 450]) expect(countsForChallenge(m({ queue }), start, end)).toBe(false);
  });
  it("ignore avant le début et à partir de la fin", () => {
    expect(countsForChallenge(m({ startMs: Date.parse(start) - 1 }), start, end)).toBe(false);
    expect(countsForChallenge(m({ startMs: Date.parse(start) }), start, end)).toBe(true);
    expect(countsForChallenge(m({ startMs: Date.parse(end) }), start, end)).toBe(false);
  });
  it("rien ne compte tant que la date n'est pas fixée", () => expect(countsForChallenge(m(), null, null)).toBe(false));
  it("ignore les remakes", () => {
    expect(isRemake({ durationS: 200, earlySurrender: false })).toBe(true);
    expect(isRemake({ durationS: 299, earlySurrender: false })).toBe(true);
    expect(isRemake({ durationS: 300, earlySurrender: false })).toBe(false);
    expect(isRemake({ durationS: 900, earlySurrender: true })).toBe(true);
    expect(countsForChallenge(m({ durationS: 180 }), start, end)).toBe(false);
  });
});
