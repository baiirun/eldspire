import traitSource from "../content/voidspire-traits-and-training.md?raw";
import backgroundSource from "../content/voidspire-bonds-and-background.md?raw";
import nameSource from "../content/voidspire-names.md?raw";

/** The twelve Actions from the rules page. */
export const voidspireActions = [
  "Haul", "Scramble", "Brawl", "Creep", "Shoot", "Scan",
  "Study", "Wrench", "Patch", "Operate", "Command", "Hustle",
] as const;

const tableSections = {
  traits: [traitSource, "d200 Traits", 200],
  training: [traitSource, "d200 Training", 200],
  backgrounds: [backgroundSource, "Backgrounds", 100],
  bonds: [backgroundSource, "Bonds", 100],
  appearances: [backgroundSource, "Appearances", 100],
  vices: [backgroundSource, "Vices", 100],
  havens: [backgroundSource, "Havens", 100],
  keepsakes: [backgroundSource, "Keepsakes", 100],
  pocketItems: [backgroundSource, "Pocket Items", 100],
  debts: [backgroundSource, "Debts", 100],
  givenNames: [nameSource, "Given Names", 100],
  familyNames: [nameSource, "Family Names", 100],
} as const;

export type VoidspireTableKey = keyof typeof tableSections;

function sectionBody(source: string, section: string): string {
  const start = source.indexOf(`\n## ${section}\n`);
  if (start < 0) throw new Error(`Missing Voidspire table section: ${section}`);

  const nextHeading = source.indexOf("\n## ", start + 4);
  return source.slice(start, nextHeading < 0 ? undefined : nextHeading);
}

function parseTable(source: string, section: string, size: number): readonly string[] {
  const entries = new Map<number, string>();

  for (const line of sectionBody(source, section).split("\n")) {
    const match = line.match(/^\|\s*(\d{1,3})\s*\|\s*(.*?)\s*\|\s*$/);
    if (!match) continue;
    entries.set(Number(match[1]), match[2]);
  }

  const values = [...entries.entries()]
    .sort(([left], [right]) => left - right)
    .map(([, value]) => value);

  if (values.length !== size) {
    throw new Error(`Expected ${size} entries in ${section}, found ${values.length}`);
  }

  return values;
}

export const voidspireTables = Object.fromEntries(
  Object.entries(tableSections).map(([key, [source, section, size]]) => [
    key,
    parseTable(source, section, size),
  ]),
) as { readonly [Key in VoidspireTableKey]: readonly string[] };
