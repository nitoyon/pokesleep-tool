import Energy, { type EnergyResult } from "../Energy";
import {
	calculateBaseFreqAndBonus,
	calculateHelpCount,
	calculateOverallSkillRate,
	calculateSkillCountFromPlan,
	createHelpCountPlan,
	createHelpCountSimulation,
	type HelpCountPlan,
	type HelpCountSimulation,
} from "../HelpCount";
import type PokemonIv from "../PokemonIv";
import type {
	BonusEffectsWithReason,
	StrengthParameter,
} from "../PokemonStrength";
import { getNatureFeature, type NatureFeature } from "./NatureGroup";
import { getSubSkillFeature, type SubSkillFeature } from "./SubSkillGroup";
import type { Amount } from "./Types";

/** Number of distinct simulation codes (see AmountCalculator.simCode) */
const simCodeCount = 7 * 4 * 3 * 2;
/** Number of distinct skill rate codes (see AmountCalculator.skillCode) */
const skillCodeCount = 4 * 3;

/** PokemonIv or a function that returns PokemonIv (created lazily). */
type IvSource = PokemonIv | (() => PokemonIv);

function resolve(iv: IvSource): PokemonIv {
	return typeof iv === "function" ? iv() : iv;
}

/**
 * Calculates the amount for many individuals of the same Pokémon.
 *
 * The calculation is split into the parts below, and each part is shared
 * between individuals that have the same effects:
 *
 * - Energy: Energy Recovery Bonus and nature (energy)
 * - Help count plan: helping speed, Helping Bonus, nature (speed) and energy
 * - Inventory simulation: inventory, ingredient finder, Berry Finding S
 *   and nature (ingredient)
 * - Skill rate: skill trigger and nature (skill)
 */
class AmountCalculator {
	private readonly param: StrengthParameter;
	private readonly bonus: BonusEffectsWithReason;
	private readonly isWhistle: boolean;

	private readonly energies = new Map<number, EnergyResult>();
	/** Plan ID for each plan code (plans with the same content share an ID) */
	private readonly planIds = new Map<number, number>();
	/** Plans indexed by plan ID (null if the base frequency is 0) */
	private readonly plans: (HelpCountPlan | null)[] = [];
	/** Plan ID for each plan content */
	private readonly planKeyToId = new Map<string, number>();
	private readonly simulations = new Map<number, HelpCountSimulation>();
	private readonly skillRates = new Map<number, number>();
	private readonly berryIngs = new Map<number, [number, number]>();
	private readonly skills = new Map<number, number>();

	constructor(
		param: StrengthParameter,
		bonus: BonusEffectsWithReason,
		isWhistle: boolean,
	) {
		this.param = param;
		this.bonus = bonus;
		this.isWhistle = isWhistle;
	}

	/** Code that determines the energy (0-5). */
	private static energyCode(s: SubSkillFeature, n: NatureFeature): number {
		return s.energyRecovery * 3 + n.energy;
	}

	/** Code that determines the help count plan (0-143). */
	private static planCode(s: SubSkillFeature, n: NatureFeature): number {
		return (
			((s.helpingSpeed * 2 + s.helpingBonus) * 3 + n.speed) * 6 +
			AmountCalculator.energyCode(s, n)
		);
	}

	/** Code that determines the inventory simulation (0-167). */
	private static simCode(s: SubSkillFeature, n: NatureFeature): number {
		return (
			((s.inventory * 4 + s.ingredientFinder) * 3 + n.ingredient) * 2 +
			s.berryFinding
		);
	}

	/** Code that determines the skill rate (0-11). */
	private static skillCode(s: SubSkillFeature, n: NatureFeature): number {
		return s.skillTrigger * 3 + n.skill;
	}

	/** Key that determines the berry and ingredient amount. */
	private berryIngKey(
		s: SubSkillFeature,
		n: NatureFeature,
		iv: IvSource,
	): number {
		return (
			this.getPlanId(s, n, iv) * simCodeCount + AmountCalculator.simCode(s, n)
		);
	}

	/** Key that determines the skill amount. */
	private skillKey(s: SubSkillFeature, n: NatureFeature, iv: IvSource): number {
		return (
			this.berryIngKey(s, n, iv) * skillCodeCount +
			AmountCalculator.skillCode(s, n)
		);
	}

	/**
	 * Calculate the berry and ingredient amount.
	 * @param s Sub-skill feature.
	 * @param n Nature feature.
	 * @param iv PokemonIv that has the given features.
	 * @returns [berry, ingredient]
	 */
	berryIngredient(
		s: SubSkillFeature,
		n: NatureFeature,
		iv: IvSource,
	): [number, number] {
		// Create PokemonIv only once
		let resolved: PokemonIv | undefined;
		const lazyIv = () => {
			resolved ??= resolve(iv);
			return resolved;
		};

		const key = this.berryIngKey(s, n, lazyIv);
		const cached = this.berryIngs.get(key);
		if (cached !== undefined) {
			return cached;
		}

		const ivForCalc = lazyIv();
		const result = calculateHelpCount(
			ivForCalc,
			this.param,
			this.getEnergy(s, n, ivForCalc),
			this.bonus,
			this.isWhistle,
			this.getSimulation(s, n, ivForCalc),
			this.plans[this.getPlanId(s, n, ivForCalc)] ?? undefined,
		);
		const ret: [number, number] = [
			result.berryCount,
			result.ingredients.reduce((p, c) => p + c.count, 0),
		];
		this.berryIngs.set(key, ret);
		return ret;
	}

	/**
	 * Calculate the skill count.
	 * @param s Sub-skill feature.
	 * @param n Nature feature.
	 * @param iv PokemonIv that has the given features.
	 * @returns Skill count.
	 */
	skill(s: SubSkillFeature, n: NatureFeature, iv: IvSource): number {
		// Create PokemonIv only once
		let resolved: PokemonIv | undefined;
		const lazyIv = () => {
			resolved ??= resolve(iv);
			return resolved;
		};

		const key = this.skillKey(s, n, lazyIv);
		const cached = this.skills.get(key);
		if (cached !== undefined) {
			return cached;
		}

		const skillCode = AmountCalculator.skillCode(s, n);
		let skillRate = this.skillRates.get(skillCode);
		if (skillRate === undefined) {
			skillRate = calculateOverallSkillRate(lazyIv(), this.param, this.bonus);
			this.skillRates.set(skillCode, skillRate);
		}

		const plan = this.plans[this.getPlanId(s, n, lazyIv)];
		const ret =
			plan === null
				? 0
				: calculateSkillCountFromPlan(
						plan,
						this.getSimulation(s, n, lazyIv),
						skillRate,
					);
		this.skills.set(key, ret);
		return ret;
	}

	/**
	 * Release the inventory simulations to save memory.
	 * The amounts already calculated are kept.
	 */
	releaseSimulations() {
		this.simulations.clear();
	}

	/** Calculate the amount for the given individual. */
	amount(iv: PokemonIv): Amount {
		const s = getSubSkillFeature(iv.activeSubSkills);
		const n = getNatureFeature(iv.nature);
		const [berry, ingredient] = this.berryIngredient(s, n, iv);
		return { berry, ingredient, skill: this.skill(s, n, iv) };
	}

	private getEnergy(
		s: SubSkillFeature,
		n: NatureFeature,
		iv: IvSource,
	): EnergyResult {
		const code = AmountCalculator.energyCode(s, n);
		let ret = this.energies.get(code);
		if (ret === undefined) {
			ret = new Energy(resolve(iv)).calculate(this.param, this.bonus);
			this.energies.set(code, ret);
		}
		return ret;
	}

	/**
	 * Returns the plan ID. Plans that have the same content share the ID
	 * (ex: energy is the same when energy is always full).
	 */
	private getPlanId(
		s: SubSkillFeature,
		n: NatureFeature,
		iv: IvSource,
	): number {
		const code = AmountCalculator.planCode(s, n);
		let id = this.planIds.get(code);
		if (id !== undefined) {
			return id;
		}

		const resolved = resolve(iv);
		const { baseFreq } = calculateBaseFreqAndBonus(
			resolved,
			this.param,
			this.bonus,
			this.isWhistle,
		);
		const plan =
			baseFreq <= 0
				? null
				: createHelpCountPlan(
						this.param,
						baseFreq,
						this.getEnergy(s, n, resolved),
						this.isWhistle,
					);
		const planKey = JSON.stringify(plan);
		id = this.planKeyToId.get(planKey);
		if (id === undefined) {
			id = this.plans.length;
			this.plans.push(plan);
			this.planKeyToId.set(planKey, id);
		}
		this.planIds.set(code, id);
		return id;
	}

	private getSimulation(
		s: SubSkillFeature,
		n: NatureFeature,
		iv: IvSource,
	): HelpCountSimulation {
		const code = AmountCalculator.simCode(s, n);
		let ret = this.simulations.get(code);
		if (ret === undefined) {
			ret = createHelpCountSimulation(resolve(iv), this.param, this.bonus);
			this.simulations.set(code, ret);
		}
		return ret;
	}
}

export default AmountCalculator;
