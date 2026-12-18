import { describe, expect, it } from "vitest";
import { characterMarkdown, generateCharacter, rerollField } from "./voidspire-generator";
import { voidspireActions, voidspireTables } from "@/data/voidspire-tables";

describe("Voidspire character tables", () => {
  it("reads the d200 and d100 tables", () => {
    expect(voidspireTables.traits).toHaveLength(200);
    expect(voidspireTables.training).toHaveLength(200);
    for (const key of ["backgrounds", "bonds", "appearances", "vices", "havens", "keepsakes", "pocketItems", "debts"] as const) {
      expect(voidspireTables[key]).toHaveLength(100);
    }
    expect(voidspireTables.traits[0]).toBe("Never Leaves Anyone Behind");
    expect(voidspireTables.training[0]).toBe("Asteroid Miner");
    expect(voidspireActions).toHaveLength(12);
  });
});

describe("Voidspire character generator", () => {
  it("rates two Actions d10, three d8 and the rest d6", () => {
    const { actions } = generateCharacter();
    const count = (die: string) => actions.filter((a) => a.die === die).length;
    expect(actions.map((a) => a.name)).toEqual([...voidspireActions]);
    expect([count("d10"), count("d8"), count("d6")]).toEqual([2, 3, 7]);
  });

  it("draws Traits, Training, one Bond and one Debt", () => {
    const c = generateCharacter(() => 0);
    expect(c.traits.map((t) => t.name)).toEqual(voidspireTables.traits.slice(0, 3));
    expect(c.training).toHaveLength(1);
    expect(c.bonds).toHaveLength(1);
    expect(c.debts).toEqual([{ name: voidspireTables.debts[0], die: "d6" }]);
  });

  it("rolls starting Luck on a d6", () => {
    const luckFor = (face: number) => generateCharacter((n) => (n === 6 ? face - 1 : 0)).luck;
    expect([1, 2, 3, 4, 5, 6].map(luckFor)).toEqual(["d4", "d6", "d6", "d8", "d8", "d10"]);
  });

  it("rerolls one field without changing the others", () => {
    const c = generateCharacter(() => 0);
    const rerolled = rerollField(c, "haven", () => 1);
    expect(rerolled.haven).toBe(voidspireTables.havens[1]);
    expect(rerolled.background).toBe(c.background);
    expect(rerolled.traits).toBe(c.traits);
  });

  it("exports a Markdown sheet grouped by what you have and what has you", () => {
    const markdown = characterMarkdown(generateCharacter(() => 0));
    expect(markdown).toContain("# Voidspire Character");
    expect(markdown).toContain("## What You Have");
    expect(markdown).toContain("## What Has You");
    expect(markdown).toContain("- Stress d4");
    expect(markdown).toContain("- Debt: ");
    expect(markdown).toContain("## Wounds\n\n- ☐ ☐ ☐");
  });
});

describe("Voidspire names", async () => {
  const { randomName } = await import("./voidspire-generator");
  it("reads the d100 name tables and joins a given and family name", () => {
    expect(voidspireTables.givenNames).toHaveLength(100);
    expect(voidspireTables.familyNames).toHaveLength(100);
    expect(randomName(() => 0)).toBe(`${voidspireTables.givenNames[0]} ${voidspireTables.familyNames[0]}`);
  });
});
