import type { StrengthParameter } from "../../PokemonStrength";
import type { MemberProfile, TeamContext, TeamMember } from "../Types";
import { addSkillActivationBonus } from "./EnergizingCheerNuzzleSkill";
import { ExtraHelpfulSkill } from "./ExtraHelpful";

/**
 * Skillful Help S.
 */
export class SkillfulHelpSkill extends ExtraHelpfulSkill {
	/**
	 * Skill level from the profile given to initialize. When triggered via
	 * Metronome or Versatile, this is already capped at the skill's max level,
	 * unlike `member.profile.skillLevel`.
	 */
	private skillLevel = 1;

	initialize(
		profile: MemberProfile,
		profiles: MemberProfile[],
		param: StrengthParameter,
	): void {
		super.initialize(profile, profiles, param);
		this.skillLevel = profile.skillLevel;
	}

	apply(member: TeamMember, _tapSec: number, sim: TeamContext): void {
		const index = Math.floor(this.rng() * sim.members.length);
		member.progress.skillExtraHelp += this.count;
		sim.members[index].progress.pendingExtraHelp += this.count;

		const skillName = "Skillful Help S";
		addSkillActivationBonus(index, skillName, this.skillLevel, sim, this.rng);
	}
}
