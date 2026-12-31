import { describe, expect, test } from "vitest";
import { enumerateNatureGroups } from "./NatureGroup";

describe("enumerateNatureGroups", () => {
	test("weights sum to 1", () => {
		const groups = enumerateNatureGroups();
		const sum = groups.reduce((p, c) => p + c.weight, 0);
		expect(sum).toBeCloseTo(1, 12);
		// 5 neutral natures and 4 EXP gains up/down natures are grouped
		expect(groups.length).toBe(1 + 4 * 3 + 4 + 4);
	});
});
