import {
  voidspireActions,
  voidspireTables,
  type VoidspireTableKey,
} from "@/data/voidspire-tables";

export type Die = "d4" | "d6" | "d8" | "d10" | "d12";

/*
 * Placeholder starting dice: none of these sizes are agreed yet.
 * Change them here once they are settled.
 */
const actionDice: readonly Die[] = ["d10", "d10", "d8", "d8", "d8"];
export const traitCount = 3;
export const trainingCount = 1;
const traitDie: Die = "d8";
const trainingDie: Die = "d8";
const bondDie: Die = "d8";
export const debtDie: Die = "d6";
export const stressDie: Die = "d4";

/** Starting Luck from a d6: 1 is d4, 2–3 d6, 4–5 d8, 6 d10. */
const luckByD6: readonly Die[] = ["d4", "d6", "d6", "d8", "d8", "d10"];

export const singleFields = [
  "background",
  "appearance",
  "vice",
  "haven",
  "keepsake",
  "pocketItem",
] as const;

export type SingleField = (typeof singleFields)[number];
export type RatedField = "actions" | "traits" | "training" | "bonds" | "debts";
export type CharacterField = SingleField | RatedField | "luck";

export const characterFields: readonly CharacterField[] = [
  "background",
  "actions",
  "traits",
  "training",
  "bonds",
  "luck",
  "debts",
  ...singleFields.slice(1),
];

const fieldTables = {
  background: "backgrounds",
  appearance: "appearances",
  vice: "vices",
  haven: "havens",
  keepsake: "keepsakes",
  pocketItem: "pocketItems",
} as const satisfies Record<SingleField, VoidspireTableKey>;

export type RatedEntry = { name: string; die: Die };

export type GeneratedCharacter = Record<SingleField, string> &
  Record<RatedField, RatedEntry[]> & { luck: Die };

export type RandomIndex = (upperBound: number) => number;

export function cryptoRandomIndex(upperBound: number): number {
  if (!Number.isInteger(upperBound) || upperBound <= 0) {
    throw new RangeError("upperBound must be a positive integer");
  }

  const values = new Uint32Array(1);
  crypto.getRandomValues(values);
  return values[0] % upperBound;
}

function takeFrom<T>(pool: T[], randomIndex: RandomIndex): T {
  const index = randomIndex(pool.length);
  if (!Number.isInteger(index) || index < 0 || index >= pool.length) {
    throw new RangeError(`Random index ${index} is invalid for a pool of ${pool.length}`);
  }
  return pool.splice(index, 1)[0];
}

function drawActions(randomIndex: RandomIndex): RatedEntry[] {
  const pool: string[] = [...voidspireActions];
  const dice = new Map<string, Die>();
  for (const die of actionDice) dice.set(takeFrom(pool, randomIndex), die);
  return voidspireActions.map((name) => ({ name, die: dice.get(name) ?? "d6" }));
}

function drawMany(table: readonly string[], count: number, die: Die, randomIndex: RandomIndex) {
  const pool = [...table];
  return Array.from({ length: count }, () => ({ name: takeFrom(pool, randomIndex), die }));
}

function drawOne(key: VoidspireTableKey, randomIndex: RandomIndex): string {
  return takeFrom([...voidspireTables[key]], randomIndex);
}

const rollers: { [Field in CharacterField]: (randomIndex: RandomIndex) => GeneratedCharacter[Field] } = {
  background: (r) => drawOne(fieldTables.background, r),
  actions: drawActions,
  traits: (r) => drawMany(voidspireTables.traits, traitCount, traitDie, r),
  training: (r) => drawMany(voidspireTables.training, trainingCount, trainingDie, r),
  bonds: (r) => drawMany(voidspireTables.bonds, 1, bondDie, r),
  luck: (r) => luckByD6[r(6)],
  debts: (r) => drawMany(voidspireTables.debts, 1, debtDie, r),
  appearance: (r) => drawOne(fieldTables.appearance, r),
  vice: (r) => drawOne(fieldTables.vice, r),
  haven: (r) => drawOne(fieldTables.haven, r),
  keepsake: (r) => drawOne(fieldTables.keepsake, r),
  pocketItem: (r) => drawOne(fieldTables.pocketItem, r),
};

/** A given name and a family name from the name tables. */
export function randomName(randomIndex: RandomIndex = cryptoRandomIndex): string {
  return `${drawOne("givenNames", randomIndex)} ${drawOne("familyNames", randomIndex)}`;
}

export function generateCharacter(
  randomIndex: RandomIndex = cryptoRandomIndex,
): GeneratedCharacter {
  const character = {} as Record<CharacterField, unknown>;
  for (const field of characterFields) character[field] = rollers[field](randomIndex);
  return character as GeneratedCharacter;
}

export function rerollField(
  character: GeneratedCharacter,
  field: CharacterField,
  randomIndex: RandomIndex = cryptoRandomIndex,
): GeneratedCharacter {
  return { ...character, [field]: rollers[field](randomIndex) };
}

export function phrase(value: string): string {
  const trimmed = value.replace(/\.$/, "");
  return trimmed.charAt(0).toLowerCase() + trimmed.slice(1);
}

export function sentence(value: string): string {
  return /[.!?]$/.test(value) ? value : `${value}.`;
}

const determiner = /^(your|the|a|an|nowhere|someone|anyone)\b/i;

/** "Ice-hauler family …" becomes "an ice-hauler family …"; "Your old crew" stays as written. */
export function withArticle(value: string): string {
  const text = phrase(value);
  if (determiner.test(text)) return text;
  const an = /^[aeiou]/i.test(text) && !/^(uni|use|usu|eu|one)/i.test(text);
  return `${an ? "an" : "a"} ${text}`;
}

/** "Recruiter who found you work" becomes "the recruiter who found you work". */
export function withThe(value: string): string {
  const text = phrase(value);
  return determiner.test(text) ? text : `the ${text}`;
}

export type SummaryPart = { text: string; strong?: boolean };

/** The summary as plain and bold runs, in the second person like the table entries. */
export type SummarySource = Pick<GeneratedCharacter, "background" | "haven"> & {
  bonds: { name: string }[];
  debts: { name: string }[];
};

export function summaryParts(c: SummarySource): SummaryPart[] {
  return [
    { text: `${sentence(c.background)} You're tied to ` },
    { text: withArticle(c.bonds[0].name), strong: true },
    { text: ", and you owe " },
    { text: withThe(c.debts[0].name), strong: true },
    { text: ". Home is " },
    { text: sentence(withArticle(c.haven)), strong: true },
  ];
}

export function characterSummary(c: SummarySource): string {
  return summaryParts(c).map((part) => part.text).join("");
}

export function characterMarkdown(c: GeneratedCharacter): string {
  const list = (entries: RatedEntry[]) =>
    entries.map((entry) => `- ${entry.name.replace(/\.$/, "")} ${entry.die}`).join("\n");

  return `# Voidspire Character

${characterSummary(c)}

## Background

- ${c.background}

## What You Have

### Actions

${list(c.actions)}

### Traits

${list(c.traits)}

### Training

${list(c.training)}

### Bonds

${list(c.bonds)}

### Luck

- Luck ${c.luck}

## What Has You

- Stress ${stressDie}
${list(c.debts).replace(/^- /, "- Debt: ")}

## Wounds

- ☐ ☐ ☐

## Texture

- Appearance: ${c.appearance}
- Vice: ${c.vice}
- Haven: ${c.haven}
- Keepsake: ${c.keepsake}
- Pocket Item: ${c.pocketItem}
`;
}
