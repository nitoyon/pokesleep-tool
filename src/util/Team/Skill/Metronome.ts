import { getMaxSkillLevel, type MainSkillName } from "../../MainSkill";
import type { StrengthParameter } from "../../PokemonStrength";
import type { MemberProfile, Skill, TeamContext, TeamMember } from "../Types";
import { BaseSkill } from "./BaseSkill";
import { createSkill } from "./SkillFactory";

/**
 * Skills that Metronome can trigger.
 *
 * Every activation of Metronome fires one of these, chosen uniformly at
 * random. The list intentionally excludes Metronome itself as well as the
 * skills that have no team-strength effect (Skill Copy, Versatile, Berry
 * Zone, ...).
 */
export const MetronomeCandidates: Readonly<MainSkillName[]> = [
	"Berry Burst",
	"Charge Energy S",
	"Charge Energy S (Moonlight)",
	"Charge Strength S",
	"Charge Strength S (Random)",
	"Charge Strength S (Stockpile)",
	"Cooking Assist S (Bulk Up)",
	"Cooking Advance S (Mystical Fire)",
	"Cooking Power-Up S",
	"Cooking Power-Up S (Minus)",
	"Dream Shard Magnet S",
	"Dream Shard Magnet S (Aura Sphere)",
	"Dream Shard Magnet S (Random)",
	"Energizing Cheer S",
	"Energizing Cheer S (Nuzzle)",
	"Energy for Everyone S",
	"Energy for Everyone S (Lunar Blessing)",
	"Extra Helpful S",
	"Helper Boost",
	"Ingredient Draw S (Hyper Cutter)",
	"Ingredient Draw S (Super Luck)",
	"Ingredient Magnet S",
	"Ingredient Magnet S (Plus)",
	"Ingredient Magnet S (Present)",
	"Skillful Help S",
	"Tasty Chance S",
];

/**
 * Metronome.
 */
export class MetronomeSkill extends BaseSkill {
	/** Handlers for every candidate, in the same order as MetronomeCandidates. */
	private candidates: Skill[] = [];

	initialize(
		profile: MemberProfile,
		profiles: MemberProfile[],
		param: StrengthParameter,
	): void {
		this.candidates = MetronomeCandidates.map((skillName) => {
			const skillLevel = Math.min(
				profile.skillLevel,
				getMaxSkillLevel(skillName),
			);
			const resolved: MemberProfile = { ...profile, skillName, skillLevel };
			const skill = createSkill(skillName, this.rng);
			skill.initialize(resolved, profiles, param);
			return skill;
		});
	}

	apply(member: TeamMember, tapSec: number, sim: TeamContext): void {
		if (this.candidates.length === 0) {
			return;
		}
		const index = Math.floor(this.rng() * this.candidates.length);
		this.candidates[index].apply(member, tapSec, sim);
	}
}
