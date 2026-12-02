import type { StrengthParameter } from "../../PokemonStrength";
import { addEnergyToAll } from "../TeamEnergy";
import type { MemberProfile, TeamContext, TeamMember } from "../Types";
import { BaseSkill } from "./BaseSkill";
import { BerryBurstSkill } from "./BerryBurst";

/**
 * Energy for Everyone S (Lunar Blessing).
 *
 * Despite its "Energy for Everyone S" name, its skillValue2 is computed via
 * the same Berry Burst team-strength calculation used by
 * Berry Burst / (Disguise) / (Draco Meteor).
 */
export class EnergyForEveryoneLunarBlessingSkill extends BaseSkill {
	skillValue2 = 0;
	private readonly berryBurst = new BerryBurstSkill();

	initialize(
		profile: MemberProfile,
		profiles: MemberProfile[],
		param: StrengthParameter,
	): void {
		super.initialize(profile, profiles, param);
		this.berryBurst.initialize(profile, profiles, param);
		this.skillValue2 = this.berryBurst.skillValue;
	}

	apply(member: TeamMember, _tapSec: number, sim: TeamContext): void {
		const { progress } = member;
		member.progress.skillEnergyForEveryone += this.skillValue;
		addEnergyToAll(this.skillValue, sim);
		this.skillValue2 = this.berryBurst.getSkillValue(sim);
		progress.skillStrength += this.skillValue2;
	}
}
