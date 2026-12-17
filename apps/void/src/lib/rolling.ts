import {
  ranges,
  stepDown,
  stepUp,
  woundBoxes,
  type CharacterSheet,
  type RatedKey,
  type SheetDie,
} from "@/lib/character-sheet";
import { cryptoRandomIndex, type Die, type RandomIndex } from "@/lib/voidspire-generator";

/** A die on the sheet that can go into a roll. Luck is rolled after, never in the roll itself. */
export type DieRef = { group: RatedKey | "stress"; index: number };

export type RolledDie = DieRef & { name: string; die: Die; face: number };

export const bands = ["fumble", "fail", "cost", "clean", "legendary"] as const;
export type Band = (typeof bands)[number];

export const bandText: Record<Band, { title: string; text: string }> = {
  fumble: { title: "Fumble", text: "Moved down from a fail." },
  fail: { title: "Fail", text: "You fail and the named risk happens." },
  cost: { title: "Succeed at a cost", text: "You succeed and choose: pay with one rolled die, or the named risk happens." },
  clean: { title: "Clean", text: "You succeed cleanly." },
  legendary: { title: "Legendary", text: "You succeed and add a fact." },
};

export function refKey(ref: DieRef): string {
  return `${ref.group}:${ref.index}`;
}

export function dieAt(sheet: CharacterSheet, ref: DieRef): { name: string; die: SheetDie } | undefined {
  if (ref.group === "stress") return { name: "Stress", die: sheet.stress };
  return sheet[ref.group][ref.index];
}

export function sides(die: Die): number {
  return Number(die.slice(1));
}

export function rollFace(die: Die, randomIndex: RandomIndex = cryptoRandomIndex): number {
  return randomIndex(sides(die)) + 1;
}

export function rollDice(
  sheet: CharacterSheet,
  refs: DieRef[],
  randomIndex: RandomIndex = cryptoRandomIndex,
): RolledDie[] {
  return refs.flatMap((ref) => {
    const entry = dieAt(sheet, ref);
    if (!entry || entry.die === "lost") return [];
    return [{ ...ref, name: entry.name, die: entry.die, face: rollFace(entry.die, randomIndex) }];
  });
}

export function highest(rolled: RolledDie[]): number {
  return Math.max(0, ...rolled.map((d) => d.face));
}

export function bandFor(face: number): Band {
  if (face >= 7) return "clean";
  if (face >= 4) return "cost";
  return "fail";
}

export function shiftBand(band: Band, by: 1 | -1): Band {
  const index = Math.min(Math.max(bands.indexOf(band) + by, 0), bands.length - 1);
  return bands[index];
}

/** Luck on 4 or more moves the result one band up, on 1–3 one band down. */
export function luckShift(face: number): 1 | -1 {
  return face >= 4 ? 1 : -1;
}

export type PayResult = { sheet: CharacterSheet; note: string };

/**
 * Paying steps a die down; Debts and Stress step up instead.
 * An Action paid with at d6 is lost and you take a Wound.
 */
export function payWith(sheet: CharacterSheet, ref: DieRef): PayResult {
  if (ref.group === "stress") {
    const before = sheet.stress;
    if (before === "d12") return { sheet, note: "Stress would step up past d12: you break down." };
    const after = stepUp(before, ranges.stress) as Die;
    return { sheet: { ...sheet, stress: after }, note: `Stress steps up from ${before} to ${after}. Your nerves fray.` };
  }

  const entries = sheet[ref.group];
  const entry = entries[ref.index];
  if (!entry || entry.die === "lost") return { sheet, note: "" };
  const replace = (die: SheetDie) => entries.map((e, i) => (i === ref.index ? { ...e, die } : e));

  if (ref.group === "debts") {
    if (entry.die === "d12") return { sheet, note: `${entry.name} would step up past d12: they own you.` };
    const after = stepUp(entry.die, ranges.debts);
    return { sheet: { ...sheet, debts: replace(after) }, note: `${entry.name} steps up from ${entry.die} to ${after}. You owe more.` };
  }

  const after = stepDown(entry.die, ranges[ref.group]);
  let next: CharacterSheet = { ...sheet, [ref.group]: replace(after) };
  if (after !== "lost") {
    return { sheet: next, note: `${entry.name} steps down from ${entry.die} to ${after}.` };
  }
  if (ref.group === "actions") {
    next = { ...next, wounds: Math.min(next.wounds + 1, woundBoxes) };
    return { sheet: next, note: `${entry.name} is lost and you take a Wound.` };
  }
  return { sheet: next, note: `${entry.name} is lost.` };
}
