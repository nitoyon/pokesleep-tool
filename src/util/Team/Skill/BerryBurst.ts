import type { MainSkillName } from "../../MainSkill";
import type { BerryBurstTeam, StrengthParameter } from "../../PokemonStrength";
import { calculateBerryBurstStrength } from "../../PokemonStrength";
import type {
	MemberProfile,
	TeamContext,
	TeamMember,
	TeamProgress,
} from "../Types";
import { BaseSkill } from "./BaseSkill";
import { calculateSpecies } from "./SkillInitializer";

/**
 * Berry Burst
 */
export class BerryBurstSkill extends BaseSkill {
	skillValue = 0;
	private profile: MemberProfile | undefined;
	private profiles: MemberProfile[] = [];
	private param: StrengthParameter | undefined;
	/** Berry Zone rate that {@link skillValue} was computed with. */
	private berryZoneRate: TeamProgress["berryZoneRate"] = {};

	initialize(
		profile: MemberProfile,
		profiles: MemberProfile[],
		param: StrengthParameter,
	): void {
		this.profile = profile;
		this.profiles = profiles;
		this.param = param;
		this.berryZoneRate = { ...param.berryZone };
		this.skillValue = calculateBerryBurstSkillValue(
			profile,
			profiles,
			param,
			profile.skillName,
			this.berryZoneRate,
		);
	}

	apply(member: TeamMember, _tapSec: number, sim: TeamContext): void {
		member.progress.skillStrength += this.getSkillValue(sim);
	}

	/**
	 * Returns the Berry Burst strength reflecting the current Berry Zone rate.
	 *
	 * Berry Zone rate can change during a simulation (e.g. Berry Zone
	 * (Psystrike)), so the value is recomputed only when it differs from the
	 * rate used last time.
	 */
	getSkillValue(sim: TeamContext): number {
		const { berryZoneRate } = sim.teamProgress;
		if (
			this.profile !== undefined &&
			this.param !== undefined &&
			!isSameBerryZoneRate(berryZoneRate, this.berryZoneRate)
		) {
			this.berryZoneRate = { ...berryZoneRate };
			this.skillValue = calculateBerryBurstSkillValue(
				this.profile,
				this.profiles,
				this.param,
				this.profile.skillName,
				this.berryZoneRate,
			);
		}
		return this.skillValue;
	}
}

function isSameBerryZoneRate(
	a: TeamProgress["berryZoneRate"],
	b: TeamProgress["berryZoneRate"],
): boolean {
	const types = new Set([...Object.keys(a), ...Object.keys(b)]) as Set<
		keyof TeamProgress["berryZoneRate"]
	>;
	for (const type of types) {
		if ((a[type] ?? 0) !== (b[type] ?? 0)) {
			return false;
		}
	}
	return true;
}

/**
 * Computes the Berry Burst team-strength value for a member.
 */
function calculateBerryBurstSkillValue(
	profile: MemberProfile,
	profiles: MemberProfile[],
	param: StrengthParameter,
	skillName: MainSkillName,
	berryZoneRate: TeamProgress["berryZoneRate"] = param.berryZone,
): number {
	const skillLevel = profile.skillLevel;
	const iv = profile.iv;
	const others = profiles.filter((_, i) => i !== profile.index);
	const members = others.map((other) => {
		return other
			? { type: other.iv.pokemon.type, level: other.iv.level }
			: { type: iv.pokemon.type, level: 0 };
	});
	const berryBurstTeam: BerryBurstTeam = {
		members,
		species: calculateSpecies(profile, profiles),
	};
	return calculateBerryBurstStrength(
		iv,
		berryBurstTeam,
		param,
		profile.bonus.berryBurst,
		skillLevel,
		skillName,
		berryZoneRate,
	).total;
}
