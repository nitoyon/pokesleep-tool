import { getSkillSubValue, type MainSkillName } from "../../MainSkill";
import type { TeamContext, TeamMember } from "../Types";
import { BaseSkill } from "./BaseSkill";
import { addEnergizingCheer } from "./EnergizingCheer";

/**
 * Energizing Cheer S (Nuzzle).
 */
export class EnergizingCheerNuzzleSkill extends BaseSkill {
	apply(member: TeamMember, tapSec: number, sim: TeamContext): void {
		const { profile } = member;
		const index = addEnergizingCheer(
			member,
			tapSec,
			this.skillValue,
			sim,
			this.rng,
		);

		const { skillLevel } = profile;
		const skillName = "Energizing Cheer S (Nuzzle)";
		addSkillActivationBonus(index, skillName, skillLevel, sim, this.rng);
	}
}

export function addSkillActivationBonus(
	index: number,
	skillName: MainSkillName,
	skillLevel: number,
	sim: TeamContext,
	rng: () => number,
): void {
	const target = sim.members[index].profile.iv;
	const count = getSkillSubValue(skillName, skillLevel);
	const p = 1 - (1 - target.skillRate) ** count;
	const rand = rng();
	if (rand > p) {
		return;
	}

	// add activation bonus
	sim.members[index].progress.hasMainSkillActivationBonus = true;
}
