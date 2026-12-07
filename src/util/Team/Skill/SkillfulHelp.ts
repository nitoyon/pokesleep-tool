import type { TeamContext, TeamMember } from "../Types";
import { addSkillActivationBonus } from "./EnergizingCheerNuzzleSkill";
import { ExtraHelpfulSkill } from "./ExtraHelpful";

/**
 * Skillful Help S.
 */
export class SkillfulHelpSkill extends ExtraHelpfulSkill {
	apply(member: TeamMember, _tapSec: number, sim: TeamContext): void {
		const index = Math.floor(this.rng() * sim.members.length);
		member.progress.skillExtraHelp += this.count;
		sim.members[index].progress.pendingExtraHelp += this.count;

		const { skillLevel } = member.profile;
		const skillName = "Skillful Help S";
		addSkillActivationBonus(index, skillName, skillLevel, sim, this.rng);
	}
}
