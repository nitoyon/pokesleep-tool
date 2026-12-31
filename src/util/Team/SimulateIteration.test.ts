import { describe, expect, test } from "vitest";
import { NoTap } from "../Energy";
import PokemonIv from "../PokemonIv";
import { buildNightCapPikachuProfile } from "./MemberProfile";
import { runIteration } from "./SimulateIteration";
import { initializeSkillValue } from "./Skill/SkillInitializer";
import { createTeamContext, resetTeamContext } from "./TeamContext";
import type { IterationResult, MemberProfile, TeamContext } from "./Types";
import {
	createTestMember,
	createTestProfile,
	createTestSim,
	testParam,
} from "./testHelpers";

describe("runIteration", () => {
	test("runs a single iteration with period = 3", () => {
		const member = createTestMember();
		const sim = createTestSim([member], { period: 3 });

		const result = runIteration(sim);

		expect(result).toHaveLength(1);
	});

	test("runs a single iteration with period = 24, crossing a cook event boundary", () => {
		const member = createTestMember();
		const sim = createTestSim([member], { period: 24 });

		const result = runIteration(sim);

		expect(result).toHaveLength(1);
		expect(result[0].berryStrength).toBeGreaterThan(0);
	});

	test("isEnergyAlwaysFull member always taps at the full-energy frequency over a 24h period", () => {
		const member = createTestMember({ isEnergyAlwaysFull: true });
		const sim = createTestSim([member], { period: 24 });

		runIteration(sim);

		const expectedHelpCount = Math.floor((24 * 60 * 60) / (2200 * 0.45));
		expect(member.progress.help.all).toBe(expectedHelpCount);
	});

	test("taps during sleep using tapFrequencyAsleep, crossing sleep and wake boundaries", () => {
		const member = createTestMember();
		const sim = createTestSim(
			[member],
			{ period: 24, tapFrequencyAwake: 120, tapFrequencyAsleep: 60 },
			{ sleepTimeSec: 43200, dayLengthSec: 86400 },
		);

		const result = runIteration(sim);

		expect(result).toHaveLength(1);
		expect(result[0].berryStrength).toBeGreaterThan(0);
	});

	test("still taps at every sleep/wake transition when both frequencies are NoTap", () => {
		const member = createTestMember({ isEnergyAlwaysFull: true });
		const sim = createTestSim(
			[member],
			{ period: 24, tapFrequencyAwake: NoTap, tapFrequencyAsleep: NoTap },
			{ sleepTimeSec: 43200, dayLengthSec: 86400 },
		);

		runIteration(sim);

		expect(member.progress.help.all).toBeGreaterThan(0);
	});

	test("grants sleep recovery at period end without entering sleeping state when period is shorter than the sleep session", () => {
		const sleepRecovery = 5;
		const member = createTestMember({ sleepRecovery }, { energy: 100 });
		const sim = createTestSim(
			[member],
			{ period: 1, tapFrequencyAwake: NoTap, tapFrequencyAsleep: NoTap },
			{ sleepTimeSec: 72000, dayLengthSec: 86400 },
		);

		runIteration(sim);

		// -6 energy for 1h
		// +5 energy for sleep recovery
		expect(member.progress.energy).toBe(100 - 6 + sleepRecovery);
		expect(sim.teamProgress.sleeping).toBe(false);
	});

	test.each([
		8, 8.5, 15.5, 16, 23.5,
	])("grants sleep recovery at period end when period = %d is shorter than a day", (period) => {
		// sleep score 100: falls asleep at 15.5h, sleeps for 8.5h
		const member = createTestMember({ sleepRecovery: 100 });
		const sim = createTestSim(
			[member],
			{ period },
			{ sleepTimeSec: 15.5 * 3600, dayLengthSec: 86400 },
		);

		runIteration(sim);

		expect(member.progress.energy).toBe(100);
		expect(member.progress.lastRecoverySec).toBe(period * 3600);
		expect(sim.teamProgress.sleeping).toBe(false);
	});

	test("help count increases with the period across the sleep session length", () => {
		const param = testParam({ sleepScore: 100 });
		const helpCounts = [7.5, 8, 8.5, 9, 15.5, 16, 23.5, 24].map((period) => {
			const sim = createTeamContext(
				false,
				[createTestProfile({ sleepRecovery: 100 })],
				{ ...param, period },
			);
			let total = 0;
			// Energy is carried over, so run enough iterations to be steady
			for (let i = 0; i < 50; i++) {
				resetTeamContext(sim);
				runIteration(sim);
				total += sim.members[0].progress.help.all;
			}
			return total;
		});

		for (let i = 1; i < helpCounts.length; i++) {
			expect(helpCounts[i]).toBeGreaterThan(helpCounts[i - 1]);
		}
	});

	test("repeats the sleep/wake tap pattern across a multi-day period", () => {
		const member = createTestMember();
		const sim = createTestSim(
			[member],
			{ period: 48, tapFrequencyAwake: 120, tapFrequencyAsleep: 60 },
			{ sleepTimeSec: 43200, dayLengthSec: 86400 },
		);

		const result = runIteration(sim);

		expect(result).toHaveLength(1);
		expect(result[0].berryStrength).toBeGreaterThan(0);
	});

	test("runs a team including Mew (Versatile) and Mr. Mime (Skill Copy)", () => {
		const mewIv = new PokemonIv({
			pokemonName: "Mew",
			level: 30,
			versatileSkill: "Charge Strength M",
		});
		const profiles = [
			createTestProfile({ index: 0, iv: mewIv, skillRate: 1 }),
			createTestProfile({
				index: 1,
				pokemonName: "Mr. Mime",
				skillRate: 1,
			}),
		];
		initializeSkillValue(profiles, testParam({ pityProc: true }));

		const sim = createTestSim(profiles, { pityProc: true }, {});
		const result = runIteration(sim);

		expect(result).toHaveLength(2);
		expect(result[0].skillCount).toBeGreaterThan(0);
		expect(result[0].skillStrength).toBeGreaterThan(0);
		expect(result[1].skillCount).toBeGreaterThan(0);
	});

	test("appends Night Cap Pikachu's result after the members", () => {
		const param = testParam({ period: 24 });
		const sim = createTeamContext(
			false,
			[createTestProfile({ skillRate: 1 })],
			param,
			buildNightCapPikachuProfile(param, 20),
		);
		resetTeamContext(sim);

		const result = runIteration(sim);

		expect(result).toHaveLength(2);
		expect(result[0].skillCount).toBeGreaterThan(0);
		expect(result[1].berryStrength).toBeGreaterThan(0);
		expect(result[1].skillCount).toBe(0);
		expect(sim.members).toHaveLength(1);
	});

	describe("berryZoneRate", () => {
		function runWithBerryZone(
			profiles: MemberProfile[],
			berryZoneRate: number,
		): { result: IterationResult[]; sim: TeamContext } {
			const param = testParam({
				period: 24,
				berryZone: { psychic: berryZoneRate },
			});
			initializeSkillValue(profiles, param);
			const sim = createTeamContext(false, profiles, param);
			resetTeamContext(sim);
			return { result: runIteration(sim), sim };
		}

		test("initial berryZoneRate increases berry strength of a psychic member", () => {
			const base = runWithBerryZone(
				[createTestProfile({ pokemonName: "Natu" })],
				0,
			);
			const zoned = runWithBerryZone(
				[createTestProfile({ pokemonName: "Natu" })],
				24,
			);

			// Each berry gets +24% (rounded up), and the berry count is unchanged
			const baseBerry1 = base.sim.members[0].progress.berry1Strength;
			const zonedBerry1 = zoned.sim.members[0].progress.berry1Strength;
			expect(zonedBerry1).toBe(Math.ceil(baseBerry1 * 1.24));
			expect(zoned.result[0].berryStrength / zonedBerry1).toBe(
				base.result[0].berryStrength / baseBerry1,
			);
		});

		test("Berry Zone (Psystrike) raises berryZoneRate and berry strength of the team", () => {
			const natu = () => createTestProfile({ index: 0, pokemonName: "Natu" });
			const without = runWithBerryZone([natu()], 12);
			const withMewtwo = runWithBerryZone(
				[
					natu(),
					createTestProfile({
						index: 1,
						pokemonName: "Mewtwo",
						skillName: "Berry Zone (Psystrike)",
						skillRate: 1,
					}),
				],
				12,
			);

			expect(without.sim.teamProgress.berryZoneRate.psychic).toBe(12);
			expect(withMewtwo.sim.teamProgress.berryZoneRate.psychic).toBeGreaterThan(
				12,
			);
			expect(withMewtwo.result[1].skillBerryZone).toBeGreaterThan(0);
			expect(withMewtwo.result[0].berryStrength).toBeGreaterThan(
				without.result[0].berryStrength,
			);
		});
	});
});
