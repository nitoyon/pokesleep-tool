import { whistlePeriod } from "../Energy";
import type PokemonIv from "../PokemonIv";
import PokemonStrength, {
	type BonusEffectsWithReason,
	type StrengthParameter,
} from "../PokemonStrength";
import AmountCalculator from "./AmountCalculator";
import { getTopPercent, type RatingDistribution } from "./Distribution";
import { enumerateNatureGroups } from "./NatureGroup";
import { enumerateSubSkillGroups } from "./SubSkillGroup";
import type { RatingResult } from "./Types";

interface CacheEntry {
	calculator: AmountCalculator;
	distribution: RatingDistribution;
}

const distributionCache = new WeakMap<
	StrengthParameter,
	Map<string, CacheEntry>
>();

/** Maximum number of distributions cached per StrengthParameter. */
const maxCacheCount = 4;

/**
 * Rating calculator.
 *
 * Compares the amount of berries, ingredients and skills of the Pokémon
 * with all individuals (all combinations of sub-skills and natures) of the
 * same Pokémon, level and ingredients, using the given StrengthParameter.
 * All combinations are assumed to be equally likely.
 */
class PokemonRating {
	private readonly iv: PokemonIv;
	private readonly param: StrengthParameter;
	private readonly originalParam: StrengthParameter;
	private readonly bonus: BonusEffectsWithReason;

	constructor(pokemonIv: PokemonIv, param: StrengthParameter) {
		const strength = new PokemonStrength(pokemonIv, param);
		this.iv = strength.pokemonIv;
		this.param = strength.parameter;
		this.originalParam = param;
		this.bonus = strength.bonusEffects;
	}

	calculate(): RatingResult {
		const iv = this.iv;
		if (iv.pokemon.frequency === 0) {
			const zero = { value: 0, topPercent: 100 };
			return {
				berry: zero,
				ingredient: zero,
				skill: zero,
				berryRate: 0,
				ingRate: 0,
				skillRate: 0,
			};
		}

		const { calculator, distribution } = this.getCacheEntry();
		const amount = calculator.amount(iv);
		return {
			berry: {
				value: amount.berry,
				topPercent: getTopPercent(distribution.berry, amount.berry),
			},
			ingredient: {
				value: amount.ingredient,
				topPercent: getTopPercent(distribution.ingredient, amount.ingredient),
			},
			skill: {
				value: amount.skill,
				topPercent: getTopPercent(distribution.skill, amount.skill),
			},
			berryRate: iv.berryRate,
			ingRate: iv.ingredientRate,
			skillRate: iv.skillRate,
		};
	}

	private getCacheEntry(): CacheEntry {
		// Sub-skills and nature don't change the distribution
		const { subSkills: _s, nature: _n, ...props } = this.iv.toProps();
		const key = JSON.stringify(props);
		let cache = distributionCache.get(this.originalParam);
		if (cache === undefined) {
			cache = new Map();
			distributionCache.set(this.originalParam, cache);
		}
		const cached = cache.get(key);
		if (cached !== undefined) {
			return cached;
		}

		const calculator = this.createCalculator();
		const distribution = this.calculateDistribution(calculator);
		// All individuals are already calculated
		calculator.releaseSimulations();
		const entry = { calculator, distribution };
		if (cache.size >= maxCacheCount) {
			const firstKey = cache.keys().next().value;
			if (firstKey !== undefined) {
				cache.delete(firstKey);
			}
		}
		cache.set(key, entry);
		return entry;
	}

	private createCalculator(): AmountCalculator {
		return new AmountCalculator(
			this.param,
			this.bonus,
			this.originalParam.period === whistlePeriod,
		);
	}

	/**
	 * Calculate the distribution of the amount over all individuals.
	 * @param calculator Calculator to be used.
	 * @returns Distribution of the amount.
	 */
	calculateDistribution(
		calculator: AmountCalculator = this.createCalculator(),
	): RatingDistribution {
		const subSkillGroups = enumerateSubSkillGroups(this.iv.level);
		const natureGroups = enumerateNatureGroups();
		const count = subSkillGroups.length * natureGroups.length;
		const weights = new Float64Array(count);
		const berry = new Float64Array(count);
		const ingredient = new Float64Array(count);
		const skill = new Float64Array(count);
		let index = 0;
		for (const s of subSkillGroups) {
			for (const n of natureGroups) {
				// PokemonIv is created only when the amount is not cached
				const iv = () =>
					this.iv.clone({ subSkills: s.subSkills, nature: n.nature });
				const [b, i] = calculator.berryIngredient(s, n, iv);
				weights[index] = s.weight * n.weight;
				berry[index] = b;
				ingredient[index] = i;
				skill[index] = calculator.skill(s, n, iv);
				index++;
			}
		}
		return {
			berry: { values: berry, weights },
			ingredient: { values: ingredient, weights },
			skill: { values: skill, weights },
		};
	}
}

export default PokemonRating;
