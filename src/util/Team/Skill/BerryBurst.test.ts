// Import through SkillFactory first so the circular Skill module graph
// (SkillFactory <-> BerryBurst family) evaluates in production order.

import {
	applySkill,
	createTestProfile,
	createTestSim,
	initSkill,
	testParam,
} from "../testHelpers";
import { createSkill } from "./SkillFactory";

describe("BerryBurstSkill", () => {
	function setup() {
		const profiles = [
			createTestProfile({
				index: 0,
				pokemonName: "Natu",
				skillName: "Berry Burst",
			}),
			createTestProfile({ index: 1, pokemonName: "Natu" }),
			createTestProfile({ index: 2, pokemonName: "Charmander" }),
		];
		const param = testParam({ fieldBonus: 0 });
		const skill = createSkill("Berry Burst");
		initSkill(skill, profiles[0], profiles, param);
		const sim = createTestSim(profiles, { fieldBonus: 0 });
		return { skill, sim };
	}

	test("reflects the current berryZoneRate of the team", () => {
		const base = setup();
		applySkill(base.skill, base.sim.members[0], 0, base.sim);
		const baseStrength = base.sim.members[0].progress.skillStrength;

		const zoned = setup();
		zoned.sim.teamProgress.berryZoneRate.psychic = 24;
		applySkill(zoned.skill, zoned.sim.members[0], 0, zoned.sim);
		const zonedStrength = zoned.sim.members[0].progress.skillStrength;

		expect(baseStrength).toBeGreaterThan(0);
		expect(zonedStrength).toBeGreaterThan(baseStrength);
	});

	test("updates the value when berryZoneRate changes during the day", () => {
		const { skill, sim } = setup();
		const member = sim.members[0];
		applySkill(skill, member, 0, sim);
		const first = member.progress.skillStrength;

		sim.teamProgress.berryZoneRate.psychic = 24;
		applySkill(skill, member, 0, sim);
		const second = member.progress.skillStrength - first;

		sim.teamProgress.berryZoneRate.psychic = 0;
		applySkill(skill, member, 0, sim);
		const third = member.progress.skillStrength - first - second;

		expect(second).toBeGreaterThan(first);
		expect(third).toBe(first);
	});
});
