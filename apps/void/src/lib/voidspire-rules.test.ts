import { describe, expect, it } from "vitest";
import rulesHtml from "../content/voidspire-rules.html?raw";

describe("Voidspire rules", () => {
  it("keeps the agreed playtest rules on the player page", () => {
    expect(rulesHtml).toContain('id="rolling"');
    expect(rulesHtml).toContain("Stress is a step die that starts at d4");
    expect(rulesHtml).toContain("add your Stress die if it isn't already in, and reroll everything");
    expect(rulesHtml).toContain("the person running the game names the risk");
    expect(rulesHtml).toContain("crossed out for good");
    for (const id of ["characters", "rolling", "paying", "wounds", "luck", "stress", "debts", "endings"]) {
      expect(rulesHtml).toContain(`href="#${id}"`);
      expect(rulesHtml).toContain(`id="${id}"`);
    }
  });

  it("keeps GM guidance off the player page", () => {
    expect(rulesHtml).not.toMatch(/\bGM\b/);
    expect(rulesHtml).not.toContain("The GM");
    expect(rulesHtml).not.toContain("2 Stress");
    expect(rulesHtml).not.toContain("There are no");
    expect(rulesHtml).not.toContain("—");
    expect(rulesHtml).not.toMatch(/shadow|flip/i);
  });
});
