import { describe, expect, it } from "vitest";
import { fromAbsoluteScore, rankLabel, toAbsoluteScore } from "@/lib/domain/score";

describe("rang → score absolu", () => {
  it("Fer IV 0 LP vaut 0", () => expect(toAbsoluteScore("IRON", "IV", 0)).toBe(0));
  it("chaque division vaut 100", () => {
    expect(toAbsoluteScore("IRON", "III", 0)).toBe(100);
    expect(toAbsoluteScore("IRON", "I", 99)).toBe(399);
  });
  it("chaque palier vaut 400", () => {
    expect(toAbsoluteScore("BRONZE", "IV", 0)).toBe(400);
    expect(toAbsoluteScore("GOLD", "II", 45)).toBe(3 * 400 + 200 + 45);
    expect(toAbsoluteScore("EMERALD", "IV", 10)).toBe(2010);
    expect(toAbsoluteScore("DIAMOND", "I", 100)).toBe(2800);
  });
  it("Maître et plus = 2800 + LP", () => {
    expect(toAbsoluteScore("MASTER", "I", 0)).toBe(2800);
    expect(toAbsoluteScore("GRANDMASTER", "I", 350)).toBe(3150);
    expect(toAbsoluteScore("CHALLENGER", null, 1200)).toBe(4000);
  });
  it("une promotion se lit comme un gain continu", () => {
    const avant = toAbsoluteScore("SILVER", "I", 90);
    const apres = toAbsoluteScore("GOLD", "IV", 12);
    expect(apres - avant).toBe(22);
  });
  it("une rétrogradation se lit comme une perte continue", () => {
    expect(toAbsoluteScore("PLATINUM", "IV", 0) - toAbsoluteScore("GOLD", "I", 78)).toBe(22);
    expect(toAbsoluteScore("GOLD", "I", 78) - toAbsoluteScore("PLATINUM", "IV", 0)).toBe(-22);
  });
  it("aller-retour score → rang", () => {
    expect(fromAbsoluteScore(1445)).toEqual({ tier: "GOLD", rank: "II", lp: 45 });
    expect(fromAbsoluteScore(2950)).toEqual({ tier: "MASTER", rank: null, lp: 150 });
  });
  it("libellés en français", () => {
    expect(rankLabel("EMERALD", "III")).toBe("Émeraude III");
    expect(rankLabel("MASTER", "I")).toBe("Maître");
    expect(rankLabel(null, null)).toBe("Non classé");
  });
});
