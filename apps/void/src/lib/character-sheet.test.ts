import { describe, expect, it } from "vitest";
import { canStepDown, canStepUp, ranges, sheetFromCharacter, stepDown, stepUp } from "./character-sheet";
import { createLocalCollection, type StorageLike } from "./local-collection";
import { generateCharacter } from "./voidspire-generator";

function memoryStorage(): StorageLike {
  const data = new Map<string, string>();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
}

describe("stepping dice on a saved sheet", () => {
  it("crosses out an Action paid with at d6 and restores it at d6", () => {
    expect(stepDown("d8", ranges.actions)).toBe("d6");
    expect(stepDown("d6", ranges.actions)).toBe("lost");
    expect(canStepDown("lost", ranges.actions)).toBe(false);
    expect(stepUp("lost", ranges.actions)).toBe("d6");
  });

  it("runs Luck out past d4 and brings it back at d4", () => {
    expect(stepDown("d4", ranges.luck)).toBe("lost");
    expect(stepUp("lost", ranges.luck)).toBe("d4");
  });

  it("keeps Stress between d4 and d12 and Debts between d6 and d12", () => {
    expect(canStepDown("d4", ranges.stress)).toBe(false);
    expect(canStepDown("d6", ranges.debts)).toBe(false);
    expect(canStepUp("d12")).toBe(false);
    expect(stepUp("d12", ranges.stress)).toBe("d12");
  });
});

describe("saved characters", () => {
  it("starts a sheet from a generated character at d4 Stress and no Wounds", () => {
    const generated = generateCharacter(() => 0);
    const sheet = sheetFromCharacter("  Mara Okafor ", generated);
    expect(sheet.name).toBe("Mara Okafor");
    expect(sheet.stress).toBe("d4");
    expect(sheet.wounds).toBe(0);
    expect(sheet.actions).toEqual(generated.actions);
    expect(sheet.actions).not.toBe(generated.actions);
  });

  it("saves, lists newest first, opens and deletes by id", async () => {
    const storage = memoryStorage();
    const collection = createLocalCollection<ReturnType<typeof sheetFromCharacter>>("test", 1, () => storage);
    const first = collection.save(sheetFromCharacter("First", generateCharacter()));
    await new Promise((r) => setTimeout(r, 5));
    const second = collection.save(sheetFromCharacter("Second", generateCharacter()));
    expect(collection.list().map((c) => c.name)).toEqual(["Second", "First"]);
    expect(collection.get(first.id)?.name).toBe("First");
    collection.save({ ...first, wounds: 2 });
    expect(collection.get(first.id)?.wounds).toBe(2);
    expect(collection.list()).toHaveLength(2);
    collection.remove(second.id);
    expect(collection.list().map((c) => c.name)).toEqual(["First"]);
  });

  it("ignores unreadable storage", () => {
    const storage = memoryStorage();
    storage.setItem("test", "not json");
    expect(createLocalCollection("test", 1, () => storage).list()).toEqual([]);
  });
});
