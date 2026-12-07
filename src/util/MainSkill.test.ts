import { describe, expect, test } from "vitest";
import pokemons from "../data/pokemons";
import { getMaxSkillLevel, matchMainSkillName } from "./MainSkill";
import Nature from "./Nature";
import PokemonIv from "./PokemonIv";

describe("MainSkill", () => {
	describe("getMaxSkillLevel", () => {
		test("returns 8 for Dream Shard Magnet S", () => {
			expect(getMaxSkillLevel("Dream Shard Magnet S")).toBe(8);
			expect(getMaxSkillLevel("Dream Shard Magnet S (Random)")).toBe(8);
		});

		test("returns 7 for skills with max level 7", () => {
			expect(getMaxSkillLevel("Ingredient Magnet S")).toBe(7);
			expect(getMaxSkillLevel("Charge Strength M")).toBe(7);
			expect(getMaxSkillLevel("Extra Helpful S")).toBe(7);
			expect(getMaxSkillLevel("Cooking Power-Up S")).toBe(7);
			expect(getMaxSkillLevel("Metronome")).toBe(7);
			expect(getMaxSkillLevel("Cooking Assist S (Bulk Up)")).toBe(7);
			expect(getMaxSkillLevel("Extra Helpful S")).toBe(7);
		});

		test("returns 6 for most skills", () => {
			expect(getMaxSkillLevel("Charge Energy S")).toBe(6);
			expect(getMaxSkillLevel("Energizing Cheer S")).toBe(6);
			expect(getMaxSkillLevel("Energy for Everyone S")).toBe(6);
			expect(getMaxSkillLevel("Helper Boost")).toBe(6);
			expect(getMaxSkillLevel("Tasty Chance S")).toBe(6);
			expect(getMaxSkillLevel("Berry Burst")).toBe(6);
		});
	});

	describe("matchMainSkillName", () => {
		test("matches skill name by prefix", () => {
			const pikachu = pokemons.find((x) => x.name === "Pikachu");
			if (pikachu === undefined) {
				throw new Error("Pikachu not found in pokemons data");
			}
			expect(matchMainSkillName(pikachu, "Ingredient Magnet S")).toBe(false);
			expect(matchMainSkillName(pikachu, "Charge Strength S")).toBe(true);
		});

		test("special case: Energy for Everyone S (Lunar Blessing) matches Berry Burst", () => {
			const cresselia = pokemons.find((x) => x.name === "Cresselia");
			if (cresselia === undefined) {
				throw new Error("Cresselia not found in pokemons data");
			}
			expect(matchMainSkillName(cresselia, "Ingredient Magnet S")).toBe(false);
			expect(matchMainSkillName(cresselia, "Berry Burst")).toBe(true);
			expect(matchMainSkillName(cresselia, "Energy for Everyone S")).toBe(true);
		});

		test("special case: Cooking Power-Up S (Minus) matches Energizing Cheer S", () => {
			const minun = pokemons.find((x) => x.name === "Minun");
			if (minun === undefined) {
				throw new Error("Toxel not found in pokemons data");
			}

			expect(matchMainSkillName(minun, "Energizing Cheer S")).toBe(true);
			expect(matchMainSkillName(minun, "Cooking Power-Up S")).toBe(true);
		});

		test("special case: Cooking Assist S (Bulk Up) matches Tasty Chance S and Ingredient Magnet S", () => {
			const heracross = pokemons.find((x) => x.name === "Heracross");
			if (heracross === undefined) {
				throw new Error("Heracross not found in pokemons data");
			}

			expect(matchMainSkillName(heracross, "Cooking Assist S")).toBe(true);
			expect(matchMainSkillName(heracross, "Tasty Chance S")).toBe(true);
			expect(matchMainSkillName(heracross, "Ingredient Magnet S")).toBe(true);
			expect(matchMainSkillName(heracross, "Berry Burst")).toBe(false);
			expect(matchMainSkillName(heracross, "Charge Strength S")).toBe(false);
		});

		test("special case: Cooking Advance S (Mystical Fire) matches Tasty Chance S", () => {
			const mismagius = pokemons.find((x) => x.name === "Mismagius");
			if (mismagius === undefined) {
				throw new Error("Mismagius not found in pokemons data");
			}

			expect(matchMainSkillName(mismagius, "Cooking Advance S")).toBe(true);
			expect(matchMainSkillName(mismagius, "Tasty Chance S")).toBe(true);
			expect(matchMainSkillName(mismagius, "Cooking Power-Up S")).toBe(true);
			expect(matchMainSkillName(mismagius, "Ingredient Magnet S")).toBe(false);
		});

		test("special case: Ingredient Draw S (Super Luck) matches Dream Shard Magnet S", () => {
			const murkrow = pokemons.find((x) => x.name === "Murkrow");
			if (murkrow === undefined) {
				throw new Error("Murkrow not found in pokemons data");
			}

			expect(matchMainSkillName(murkrow, "Dream Shard Magnet S")).toBe(true);
			expect(matchMainSkillName(murkrow, "Ingredient Draw S")).toBe(true);
			expect(matchMainSkillName(murkrow, "Energy for Everyone S")).toBe(false);
		});

		test("special case: Energizing Cheer S (Heal Pulse) matches Extra Helpful S", () => {
			const latias = pokemons.find((x) => x.name === "Latias");
			if (latias === undefined) {
				throw new Error("Latias not found in pokemons data");
			}

			expect(matchMainSkillName(latias, "Extra Helpful S")).toBe(true);
			expect(matchMainSkillName(latias, "Energizing Cheer S")).toBe(true);
			expect(matchMainSkillName(latias, "Berry Burst")).toBe(false);
		});

		describe("Mew versatile special cases", () => {
			test("Mew with versatileSkill set matches that skill", () => {
				const mew = pokemons.find((x) => x.name === "Mew");
				if (mew === undefined) {
					throw new Error("Mew not found in pokemons data");
				}
				const iv = new PokemonIv({
					pokemonName: "Mew",
					versatileSkill: "Charge Strength M",
				});

				expect(matchMainSkillName(mew, "Charge Strength M", false, iv)).toBe(
					true,
				);
				expect(matchMainSkillName(mew, "Ingredient Magnet S", false, iv)).toBe(
					false,
				);
			});

			test("Mew with no iv matches all VersatileCandidates", () => {
				const mew = pokemons.find((x) => x.name === "Mew");
				if (mew === undefined) {
					throw new Error("Mew not found in pokemons data");
				}

				expect(matchMainSkillName(mew, "Metronome")).toBe(true);
				expect(matchMainSkillName(mew, "Charge Strength M")).toBe(true);
				expect(matchMainSkillName(mew, "Ingredient Magnet S")).toBe(true);
				expect(matchMainSkillName(mew, "Helper Boost")).toBe(false);
			});
		});

		describe("Toxel evolution special cases", () => {
			test("Toxel with Amped nature evolves to Ingredient Magnet S (Plus)", () => {
				const toxel = pokemons.find((x) => x.name === "Toxel");
				if (toxel === undefined) {
					throw new Error("Toxel not found in pokemons data");
				}
				const iv = new PokemonIv({
					pokemonName: "Toxel",
					nature: new Nature("Hardy"), // Amped nature
				});

				expect(matchMainSkillName(toxel, "Ingredient Magnet S", true, iv)).toBe(
					true,
				);
				expect(matchMainSkillName(toxel, "Cooking Power-Up S", true, iv)).toBe(
					false,
				);
			});

			test("Toxel with Low Key nature evolves to Cooking Power-Up S (Minus)", () => {
				const toxel = pokemons.find((x) => x.name === "Toxel");
				if (toxel === undefined) {
					throw new Error("Toxel not found in pokemons data");
				}
				const iv = new PokemonIv({
					pokemonName: "Toxel",
					nature: new Nature("Bold"), // Low Key nature
				});

				expect(matchMainSkillName(toxel, "Cooking Power-Up S", true, iv)).toBe(
					true,
				);
				expect(matchMainSkillName(toxel, "Ingredient Magnet S", true, iv)).toBe(
					false,
				);
			});

			test("Non-Toxel pokemon ignores evolution parameters", () => {
				const pikachu = pokemons.find((x) => x.name === "Pikachu");
				if (pikachu === undefined) {
					throw new Error("Pikachu not found in pokemons data");
				}
				const iv = new PokemonIv({
					pokemonName: "Pikachu",
					nature: new Nature("Hardy"),
				});

				// Should always match based on normal skill, regardless of evolved flag
				expect(matchMainSkillName(pikachu, "Charge Strength S", true, iv)).toBe(
					true,
				);
				expect(
					matchMainSkillName(pikachu, "Ingredient Magnet S", true, iv),
				).toBe(false);
			});
		});

		describe("Riolu evolution special cases", () => {
			test("Riolu evolves to Dream Shard Magnet S (Aura Sphere), matching both Dream Shard Magnet S and Charge Strength S", () => {
				const riolu = pokemons.find((x) => x.name === "Riolu");
				if (riolu === undefined) {
					throw new Error("Riolu not found in pokemons data");
				}
				const iv = new PokemonIv({ pokemonName: "Riolu" });

				expect(
					matchMainSkillName(riolu, "Dream Shard Magnet S", true, iv),
				).toBe(true);
				expect(matchMainSkillName(riolu, "Charge Strength S", true, iv)).toBe(
					true,
				);
				expect(matchMainSkillName(riolu, "Ingredient Magnet S", true, iv)).toBe(
					false,
				);
			});

			test("Riolu without evolved flag keeps its normal skill", () => {
				const riolu = pokemons.find((x) => x.name === "Riolu");
				if (riolu === undefined) {
					throw new Error("Riolu not found in pokemons data");
				}
				const iv = new PokemonIv({ pokemonName: "Riolu" });

				expect(matchMainSkillName(riolu, "Charge Strength S", false, iv)).toBe(
					false,
				);
			});
		});

		describe("Misdreavus evolution special cases", () => {
			test("Misdreavus evolves to Cooking Advance S (Mystical Fire), matching Tasty Chance S", () => {
				const misdreavus = pokemons.find((x) => x.name === "Misdreavus");
				if (misdreavus === undefined) {
					throw new Error("Misdreavus not found in pokemons data");
				}
				const iv = new PokemonIv({ pokemonName: "Misdreavus" });

				expect(
					matchMainSkillName(misdreavus, "Cooking Advance S", true, iv),
				).toBe(true);
				expect(matchMainSkillName(misdreavus, "Tasty Chance S", true, iv)).toBe(
					true,
				);
				expect(matchMainSkillName(misdreavus, "Tasty Chance S", true)).toBe(
					true,
				);
				expect(
					matchMainSkillName(misdreavus, "Tasty Chance S", false, iv),
				).toBe(false);
			});
		});

		test("Pokémon with multiple evolutions matches any of their skills", () => {
			const eevee = pokemons.find((x) => x.name === "Eevee");
			if (eevee === undefined) {
				throw new Error("Eevee not found in pokemons data");
			}
			const iv = new PokemonIv({ pokemonName: "Eevee" });

			const skills = new Set(
				pokemons
					.filter((x) => x.ancestor === eevee.id && x.evolutionLeft === 0)
					.map((x) => x.skill),
			);
			for (const skill of skills) {
				expect(matchMainSkillName(eevee, skill, true, iv)).toBe(true);
			}
		});
	});
});
