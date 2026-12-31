import { describe, expect, test } from "vitest";
import { enumerateSubSkillGroups } from "./SubSkillGroup";

describe("enumerateSubSkillGroups", () => {
	test.each([1, 10, 25, 50, 70, 80, 100])("weights sum to 1 (Lv%i)", (lv) => {
		const sum = enumerateSubSkillGroups(lv).reduce((p, c) => p + c.weight, 0);
		expect(sum).toBeCloseTo(1, 12);
	});

	test("Lv1 has only one group", () => {
		expect(enumerateSubSkillGroups(1)).toHaveLength(1);
	});

	test("Inventory Up S + M is grouped with Inventory Up L", () => {
		// Lv25: 2 slots
		const groups = enumerateSubSkillGroups(25);
		const inv3 = groups.filter(
			(g) => g.inventory === 3 && g.helpingSpeed + g.skillTrigger === 0,
		);
		const onlyInv3 = inv3.filter(
			(g) =>
				g.helpingBonus +
					g.berryFinding +
					g.ingredientFinder +
					g.energyRecovery ===
				0,
		);
		expect(onlyInv3).toHaveLength(1);
		// {Inventory Up L, one of 5 irrelevant} + {Inventory Up S, M}
		expect(onlyInv3[0].weight).toBeCloseTo(6 / 136, 12);
	});
});
