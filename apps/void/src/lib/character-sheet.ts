import { createLocalCollection, newId } from "@/lib/local-collection";
import { stressDie, type Die, type GeneratedCharacter, type SingleField } from "@/lib/voidspire-generator";

/** A die on a saved sheet. "lost" is crossed out: an Action, Trait, Training or Bond paid with at d6, or Luck run out. */
export type SheetDie = Die | "lost";

export type SheetEntry = { name: string; die: SheetDie };

export type RatedKey = "actions" | "traits" | "training" | "bonds" | "debts";

export const woundBoxes = 3;

export type CharacterSheet = Record<SingleField, string> &
  Record<RatedKey, SheetEntry[]> & {
    id: string;
    name: string;
    createdAt: string;
    updatedAt: string;
    luck: SheetDie;
    stress: Die;
    /** Marked Wound boxes, 0 to 3. */
    wounds: number;
  };

const ladder: readonly Die[] = ["d4", "d6", "d8", "d10", "d12"];

/** How far each kind of die can move. Debts and Stress stop at their ends; the rest can be crossed out. */
export type DieRange = { lowest: Die; canBeLost: boolean };

export const ranges = {
  actions: { lowest: "d6", canBeLost: true },
  traits: { lowest: "d6", canBeLost: true },
  training: { lowest: "d6", canBeLost: true },
  bonds: { lowest: "d6", canBeLost: true },
  debts: { lowest: "d6", canBeLost: false },
  luck: { lowest: "d4", canBeLost: true },
  stress: { lowest: "d4", canBeLost: false },
} as const satisfies Record<RatedKey | "luck" | "stress", DieRange>;

export function stepUp(die: SheetDie, range: DieRange): SheetDie {
  if (die === "lost") return range.lowest;
  return ladder[Math.min(ladder.indexOf(die) + 1, ladder.length - 1)];
}

export function stepDown(die: SheetDie, range: DieRange): SheetDie {
  if (die === "lost") return die;
  if (die === range.lowest) return range.canBeLost ? "lost" : die;
  return ladder[ladder.indexOf(die) - 1];
}

export function canStepUp(die: SheetDie): boolean {
  return die !== "d12";
}

export function canStepDown(die: SheetDie, range: DieRange): boolean {
  return die !== "lost" && (die !== range.lowest || range.canBeLost);
}

export function sheetFromCharacter(name: string, character: GeneratedCharacter): CharacterSheet {
  const now = new Date().toISOString();
  const copy = (entries: { name: string; die: Die }[]) => entries.map((entry) => ({ ...entry }));
  return {
    id: newId(),
    name: name.trim(),
    createdAt: now,
    updatedAt: now,
    background: character.background,
    appearance: character.appearance,
    vice: character.vice,
    haven: character.haven,
    keepsake: character.keepsake,
    pocketItem: character.pocketItem,
    actions: copy(character.actions),
    traits: copy(character.traits),
    training: copy(character.training),
    bonds: copy(character.bonds),
    debts: copy(character.debts),
    luck: character.luck,
    stress: stressDie,
    wounds: 0,
  };
}

export const savedCharacters = createLocalCollection<CharacterSheet>("voidspire:characters", 1);
