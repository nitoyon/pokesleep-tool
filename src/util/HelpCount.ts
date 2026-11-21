import { isExpertField } from "../data/fields";
import type { IngredientName } from "../data/pokemons";
import {
	AlwaysTap,
	type EfficiencyEvent,
	type EnergyParameter,
	type EnergyResult,
	NoTap,
} from "./Energy";
import {
	bonusEffectToInventoryBonus,
	type InventoryBonus,
} from "./InventoryBonus";
import type PokemonIv from "./PokemonIv";
import type { BagUsagePerHelpDetailItem, IngredientSlot } from "./PokemonIv";
import type { BonusEffectsWithReason } from "./PokemonStrength";

/**
 * Represents help count split by normal and sneaky snacking.
 */
export type NormalAndSnackingHelpCount = {
	/** Total help count (normal + sneakySnacking) */
	all: number;
	/** Help count stored in Pokemon's inventory */
	normal: number;
	/** Help count directly granted to Snorlax (all berries) */
	sneakySnacking: number;
};

/**
 * Represents the result of ingredient help calculation.
 */
export interface IngredientHelp {
	/** Ingredient name. */
	name: IngredientName;
	/** Ingredient count. */
	count: number;
	/** Overflow ingredient count */
	overflowCount: number;
	/** Help count. */
	helpCount: number;
	/** Ingredient count by single help (0 if locked) */
	countPerHelp: number;
	/** Array of ingredient slot */
	slots: IngredientSlot[];
}

/**
 * Represents the help count breakdown by berry, ingredient, and skill.
 */
export interface HelpCountResult {
	/** Base frequency per help (energy=0) */
	baseFreq: number;
	/** Carry limit with bonus (Good camp ticket & event bonus) */
	carryLimit: number;
	/** Bonus that affect inventory consumption. */
	inventoryBonus: InventoryBonus;
	/** Sleep time required to fulfill inventory. -1 when not fulfilled. */
	timeToFullInventory: number;

	/** Total help count during the specified period */
	total: NormalAndSnackingHelpCount;
	/** Awake help count */
	awake: NormalAndSnackingHelpCount;
	/** Asleep help count */
	asleep: NormalAndSnackingHelpCount;

	/** Berry rate */
	berryRate: number;
	/**
	 * The number of berries brought by the Pokémon.
	 * (berryNormalHelpCount * berryCountPerNormalHelp +
	 * berrySneakySnackingCount * berryCountPerSneakySnacking)
	 */
	berryCount: number;
	/** Berry help count (normal help + sneaky snacking) */
	berryHelpCount: number;
	/** Berry help count (normal help) */
	berryNormalHelpCount: number;
	/** Berry help count (sneaky snacking) */
	berrySneakySnackingCount: number;
	/** Berry count per normal help */
	berryCountPerNormalHelp: number;
	/**
	 * Berry count per sneaky snacking
	 *
	 * This value is different from berryCountPerNormalHelp when
	 * an event bonus for berries is active.
	 */
	berryCountPerSneakySnacking: number;
	/** Event item help count (e.g. big berry) */
	eventItemHelpCount: number;
	/** The number of event items (e.g. big berries) brought by the Pokémon. */
	eventItemCount: number;
	/** Ingredient rate */
	ingRate: number;
	/** Number of ingredient slots (e.g., AAA Lv60 → 3) */
	ingSlotCount: number;
	/** Ingredient help count */
	ingHelpCount: number;
	/** Ing1 name and count */
	ing1: IngredientSlot;
	/** Ing2 name and count */
	ing2: IngredientSlot;
	/** Ing3 name and count */
	ing3: IngredientSlot;
	/** Ing1 ~ Ing3 name, count */
	ingredients: IngredientHelp[];
	/** Skill rate */
	skillRate: number;
	/** Overall skill rate (with pity proc) */
	overallSkillRate: number;
	/** Total skill count */
	skillCount: number;
	/** Skill% after wakeup */
	skillProbabilityAfterWakeup: {
		/** Skill triggered once% after wakeup */
		once: number;
		/** Skill triggered twice% after wakeup.
		 * Always 0 if specialty is not skill.
		 */
		twice: number;
	};
}

/**
 * Calculate help count for the given condition.
 *
 * @param iv The Pokémon with the Berry Burst skill.
 * @param param The strength parameters, including team settings.
 * @param energy The energy calculation result.
 * @param bonus The help bonus.
 * @param isWhistle Whether the whistle is used.
 * @param simCache Optional inventory simulation to reuse.
 *   It must be created by {@link createHelpCountSimulation}.
 * @param planCache Optional help count plan to reuse.
 *   It must be created by {@link createHelpCountPlan}.
 * @returns Help count calculated.
 */
export function calculateHelpCount(
	iv: PokemonIv,
	param: EnergyParameter,
	energy: EnergyResult,
	bonus: BonusEffectsWithReason,
	isWhistle: boolean,
	simCache?: HelpCountSimulation,
	planCache?: HelpCountPlan,
): HelpCountResult {
	// Initialize return value
	const ret: HelpCountResult = initializeHelpCountResult(
		iv,
		param,
		energy,
		bonus,
		isWhistle,
	);
	if (ret.baseFreq <= 0) {
		return ret;
	}

	const helpPlan =
		planCache ?? createHelpCountPlan(param, ret.baseFreq, energy, isWhistle);
	const simulation =
		simCache ??
		createHelpCountSimulation(iv, param, bonus, ret.overallSkillRate);

	// Awake helps
	applyTapPlan(ret, helpPlan.awake, simulation);
	ret.awake = { ...ret.total };

	// Asleep helps
	applyTapPlan(ret, helpPlan.asleep, simulation);
	ret.asleep = {
		all: ret.total.all - ret.awake.all,
		normal: ret.total.normal - ret.awake.normal,
		sneakySnacking: ret.total.sneakySnacking - ret.awake.sneakySnacking,
	};

	// Skill count (count rate is already multiplied)
	ret.skillCount = calculateSkillCountFromPlan(
		helpPlan,
		simulation,
		ret.overallSkillRate,
	);

	// multiply count rate
	const countRate = helpPlan.countRate;
	if (countRate > 1) {
		ret.berryHelpCount *= countRate;
		ret.berryNormalHelpCount *= countRate;
		ret.berrySneakySnackingCount *= countRate;
		ret.eventItemHelpCount *= countRate;
		ret.eventItemCount *= countRate;
		ret.ingHelpCount *= countRate;
		ret.ingredients.forEach((x) => {
			x.count *= countRate;
		});

		function multiply(help: NormalAndSnackingHelpCount) {
			help.all *= countRate;
			help.normal *= countRate;
			help.sneakySnacking *= countRate;
		}
		multiply(ret.total);
		multiply(ret.awake);
		multiply(ret.asleep);
	}

	return ret;
}

/**
 * Create the inventory simulation used by {@link calculateHelpCount}.
 *
 * The simulation depends only on the carry limit, the bag usage per help
 * and the berry count of `iv` (not on the help frequency, energy or skill
 * rate), so it can be shared between Pokémon that have the same values.
 *
 * @param iv The Pokémon.
 * @param param The strength parameters.
 * @param bonus The help bonus.
 * @param skillRate Default skill rate used by the simulation.
 * @returns A new simulation.
 */
export function createHelpCountSimulation(
	iv: PokemonIv,
	param: EnergyParameter,
	bonus: BonusEffectsWithReason,
	skillRate?: number,
): HelpCountSimulation {
	return new HelpCountSimulation(
		iv,
		param.isGoodCampTicketSet,
		skillRate,
		bonusEffectToInventoryBonus(bonus),
	);
}

function initializeHelpCountResult(
	iv: PokemonIv,
	param: EnergyParameter,
	energy: EnergyResult,
	bonus: BonusEffectsWithReason,
	isWhistle: boolean,
): HelpCountResult {
	const { baseFreq, inventoryBonus } = calculateBaseFreqAndBonus(
		iv,
		param,
		bonus,
		isWhistle,
	);
	const carryLimit = Math.ceil(
		(iv.carryLimit + bonus.carryLimitAdd) *
			(bonus.carryLimitMul ?? 1) *
			(param.isGoodCampTicketSet ? 1.2 : 1),
	);

	const level = iv.level;
	const ingEventAdd: number = isWhistle ? 0 : bonus.ingredient;

	let ingSlotCount = 0;
	const ing1 = { ...iv.ingredient1 };
	if (iv.ingredient1.count > 0) {
		ingSlotCount++;
		ing1.count += ingEventAdd;
	}

	const ing2 = { ...iv.ingredient2, count: 0 };
	if (level >= 30 && iv.ingredient2.count > 0) {
		ingSlotCount++;
		ing2.count = iv.ingredient2.count + ingEventAdd;
	}

	const ing3 = { ...iv.ingredient3, count: 0 };
	if (level >= 60 && iv.ingredient3.count > 0) {
		ingSlotCount++;
		ing3.count = iv.ingredient3.count + ingEventAdd;
	}

	const skillRate = iv.skillRate * bonus.skillTrigger;
	const overallSkillRate = calculateOverallSkillRate(iv, param, bonus);

	const timeToFullInventory = calculateTimeToFullInventory(
		iv,
		baseFreq,
		inventoryBonus,
		param,
		carryLimit,
		energy,
	);

	const ret: HelpCountResult = {
		baseFreq,
		carryLimit,
		inventoryBonus,
		timeToFullInventory,

		total: {
			all: 0,
			normal: 0,
			sneakySnacking: 0,
		},
		awake: {
			all: 0,
			normal: 0,
			sneakySnacking: 0,
		},
		asleep: {
			all: 0,
			normal: 0,
			sneakySnacking: 0,
		},

		berryRate: iv.berryRate,
		berryCount: 0,
		berryHelpCount: 0,
		berryNormalHelpCount: 0,
		berrySneakySnackingCount: 0,
		berryCountPerNormalHelp: iv.berryCount + bonus.berry,
		berryCountPerSneakySnacking: iv.berryCount,
		eventItemHelpCount: 0,
		eventItemCount: 0,
		ingRate: iv.ingredientRate,
		ingSlotCount,
		ingHelpCount: 0,
		ing1,
		ing2,
		ing3,
		ingredients: [],
		skillRate,
		overallSkillRate,
		skillCount: 0,
		skillProbabilityAfterWakeup: { once: 0, twice: 0 },
	};

	// initialize ingredients
	function addIngredients(ret: HelpCountResult, ing: IngredientSlot) {
		const entry = ret.ingredients.find((x) => x.name === ing.name);
		if (entry !== undefined) {
			entry.slots.push(ing);
			return;
		}
		ret.ingredients.push({
			name: ing.name,
			count: 0,
			overflowCount: 0,
			countPerHelp: ing.count,
			helpCount: 0,
			slots: [ing],
		});
	}
	addIngredients(ret, ret.ing1);
	if (ret.ingSlotCount >= 2) {
		addIngredients(ret, ret.ing2);
	}
	if (ret.ingSlotCount >= 3) {
		addIngredients(ret, ret.ing3);
	}

	// Fix ingredients.countPerHelp to the average countPerHelp
	for (const ing of ret.ingredients) {
		ing.countPerHelp =
			ing.slots.reduce((p, c) => p + c.count, 0) / ing.slots.length;
	}

	return ret;
}

/**
 * Calculate the overall skill rate per help.
 * @param iv PokemonIv instance.
 * @param param Strength parameters.
 * @param bonus The help bonus.
 * @returns Skill rate including the bonus (and pity proc if enabled).
 */
export function calculateOverallSkillRate(
	iv: PokemonIv,
	param: EnergyParameter,
	bonus: BonusEffectsWithReason,
): number {
	const skillRate = iv.skillRate * bonus.skillTrigger;
	return !param.pityProc
		? skillRate
		: iv.calculateSkillRateWithPityProc(skillRate);
}

/**
 * Calculate base help frequency and inventory bonus.
 * @param iv PokemonIv instance.
 * @param param Strength parameters.
 * @param bonus The help bonus.
 * @param isWhistle Whether the whistle is used.
 * @returns Base help frequency and inventory bonus.
 */
export function calculateBaseFreqAndBonus(
	iv: PokemonIv,
	param: EnergyParameter,
	bonus: BonusEffectsWithReason,
	isWhistle: boolean,
): {
	baseFreq: number;
	inventoryBonus: InventoryBonus;
} {
	const helpBonusCount =
		param.helpBonusCount + (iv.hasHelpingBonusInActiveSubSkills ? 1 : 0);
	const isExpertMode = isExpertField(param.fieldIndex) && !isWhistle;
	const isFavoriteBerry =
		isExpertMode && param.favoriteType.includes(iv.pokemon.type);
	const isMainBerry = isExpertMode && param.favoriteType[0] === iv.pokemon.type;
	const isNonFavoriteBerry = isExpertMode && !isFavoriteBerry;

	const baseFreq = iv.getBaseFrequency(
		helpBonusCount,
		param.isGoodCampTicketSet,
		isMainBerry,
		isNonFavoriteBerry,
		param.fieldIndex,
	);
	const inventoryBonus = bonusEffectToInventoryBonus(bonus);
	return { baseFreq, inventoryBonus };
}

function calculateTimeToFullInventory(
	iv: PokemonIv,
	baseFreq: number,
	inventoryBonus: InventoryBonus,
	param: EnergyParameter,
	carryLimit: number,
	energy: EnergyResult,
) {
	const alwaysSnacking = param.tapFrequencyAwake === NoTap;
	const alwaysTapAsleep = param.tapFrequencyAsleep === AlwaysTap;
	// Big berries also occupy the inventory (on average bigBerryRate * bigBerryCount)
	const bagUsagePerHelp =
		iv.getBagUsagePerHelp(inventoryBonus) +
		inventoryBonus.eventItemRate * inventoryBonus.eventItemCount;

	if (baseFreq === 0) {
		return 0;
	}

	// calculate timeToFullInventory & timeFullInventory
	let carryLeft = carryLimit;
	let timeToFullInventory = 9999; // elapsed time since sleep start when bag becomes full
	const sleepEfficiencies =
		alwaysSnacking || alwaysTapAsleep
			? []
			: energy.efficiencies.filter((x) => !x.isAwake);
	for (const efficiency of sleepEfficiencies) {
		// calculate help count for this efficiency
		const time = efficiency.end - efficiency.start;
		const freq = baseFreq * efficiency.frequencyRate;
		const helpCount = (time * 60) / freq;

		// calculate bag usage for this efficiency
		const bagUsage = bagUsagePerHelp * helpCount;
		if (bagUsage < carryLeft) {
			carryLeft -= bagUsage;
			continue;
		}

		// If bag reaches full capacity at this frequency, calculate when the bag
		// becomes full
		const requiredHelpCount = carryLeft / bagUsagePerHelp;
		timeToFullInventory =
			(requiredHelpCount * freq) / 60 +
			efficiency.start -
			sleepEfficiencies[0].start;
		break;
	}

	if (timeToFullInventory > 1440) {
		timeToFullInventory = -1;
	}

	return timeToFullInventory;
}

/**
 * Helps in a period (awake or asleep), split by tap.
 */
export type TapPlan =
	| {
			/** No help in this period */
			type: "none";
	  }
	| {
			/** All helps are sneaky snacking */
			type: "snacking";
			helpCount: number;
	  }
	| {
			/** All helps are collected immediately */
			type: "alwaysTap";
			helpCount: number;
			/** Whether skill is counted */
			countSkill: boolean;
	  }
	| {
			/** Tap periodically and simulate inventory for each tap */
			type: "periodicTap";
			/** Help count for each tap */
			helpCounts: number[];
			/** Whether skill is not counted */
			sneakySnacking: boolean;
			/** Whether to store skill probability after wakeup */
			countWakeupSkillCount: boolean;
	  };

/**
 * Represents how many helps occur in each tap.
 *
 * It depends only on the parameter, base frequency, energy and whistle,
 * so it can be shared between Pokémon that have the same values.
 */
export interface HelpCountPlan {
	awake: TapPlan;
	asleep: TapPlan;
	countRate: number;
}

/**
 * Create a help count plan used by {@link calculateHelpCount}.
 * @param param The strength parameters, including team settings.
 * @param baseFreq Base frequency.
 * @param energy The energy calculation result.
 * @param isWhistle Whether the whistle is used.
 * @returns Help count plan.
 */
export function createHelpCountPlan(
	param: EnergyParameter,
	baseFreq: number,
	energy: EnergyResult,
	isWhistle: boolean,
): HelpCountPlan {
	const countRate = param.period < 0 ? 1 : Math.ceil(param.period / 24);

	// Calculate help count
	const sleepScoreSeconds = (param.sleepScore * 510 * 60) / 100;
	const awakeSeconds = Math.min(
		1440 * 60 - sleepScoreSeconds,
		param.period * 60 * 60,
	);
	const sleepSeconds = Math.min(
		sleepScoreSeconds,
		param.period * 60 * 60 - awakeSeconds,
	);

	const awake = createAwakeTapPlan(
		param,
		awakeSeconds,
		baseFreq,
		energy,
		isWhistle,
	);
	const asleep = createAsleepTapPlan(
		param,
		sleepSeconds,
		baseFreq,
		energy,
		isWhistle,
	);

	return { awake, asleep, countRate };
}

/**
 * Create awake tap plan.
 * @param param The strength parameters, including team settings.
 * @param awakeSeconds Awake seconds
 * @param baseFreq Base frequency.
 * @param energy The energy calculation result.
 * @param isWhistle Whether the whistle is used.
 */
function createAwakeTapPlan(
	param: EnergyParameter,
	awakeSeconds: number,
	baseFreq: number,
	energy: EnergyResult,
	isWhistle: boolean,
): TapPlan {
	// Specified help count
	if (param.period < 0) {
		return { type: "alwaysTap", helpCount: -param.period, countSkill: false };
	}

	// Calculate help count
	const tapIntervalAwake =
		param.tapFrequencyAwake === AlwaysTap || param.tapFrequencyAwake === NoTap
			? awakeSeconds
			: param.tapFrequencyAwake * 60;
	const helpCounts = calculateHelpCountPerTap(
		energy.efficiencies,
		0,
		baseFreq,
		tapIntervalAwake,
		awakeSeconds,
	);

	// NoTap: Sneaky snacking
	if (param.tapFrequencyAwake === NoTap) {
		return { type: "snacking", helpCount: helpCounts[0] };
	}

	// AlwaysTap or Whistle: Always tap simulation
	if (param.tapFrequencyAwake === AlwaysTap || isWhistle) {
		return {
			type: "alwaysTap",
			helpCount: helpCounts[0],
			countSkill: !isWhistle,
		};
	}

	// Tap frequency simulation
	return {
		type: "periodicTap",
		helpCounts,
		sneakySnacking: false,
		countWakeupSkillCount: false,
	};
}

/**
 * Create asleep tap plan.
 * @param param The strength parameters, including team settings.
 * @param sleepSeconds Sleep seconds
 * @param baseFreq Base frequency.
 * @param energy The energy calculation result.
 * @param isWhistle Whether the whistle is used.
 */
function createAsleepTapPlan(
	param: EnergyParameter,
	sleepSeconds: number,
	baseFreq: number,
	energy: EnergyResult,
	isWhistle: boolean,
): TapPlan {
	// Skip for help count and whistle
	if (param.period < 0 || isWhistle) {
		return { type: "none" };
	}

	// Skip if sleep seconds is 0
	if (sleepSeconds <= 0) {
		return { type: "none" };
	}

	// Calculate help count
	const tapIntervalAsleep =
		param.tapFrequencyAsleep === AlwaysTap || param.tapFrequencyAsleep === NoTap
			? sleepSeconds
			: param.tapFrequencyAsleep * 60;
	const asleepHelpCounts = calculateHelpCountPerTap(
		energy.efficiencies,
		1440 * 60 - sleepSeconds,
		baseFreq,
		tapIntervalAsleep,
		sleepSeconds,
	);

	// Always sneaky snacking simulation
	if (param.tapFrequencyAwake === NoTap) {
		return { type: "snacking", helpCount: asleepHelpCounts[0] };
	}

	// Always tap simulation
	if (param.tapFrequencyAsleep === AlwaysTap) {
		return {
			type: "alwaysTap",
			helpCount: asleepHelpCounts[0],
			countSkill: true,
		};
	}

	// Tap frequency simulation (Including NoTap)
	const sneakySnacking =
		param.tapFrequencyAwake === NoTap && param.tapFrequencyAsleep === NoTap;
	const countWakeupSkillCount =
		param.tapFrequencyAwake !== NoTap && param.tapFrequencyAsleep === NoTap;
	return {
		type: "periodicTap",
		helpCounts: asleepHelpCounts,
		sneakySnacking,
		countWakeupSkillCount,
	};
}

/**
 * Add helps in the tap plan to the HelpCountResult (except skill count).
 * @param ret HelpCountResult object.
 * @param tapPlan Tap plan.
 * @param simulation HelpCountSimulation object.
 */
function applyTapPlan(
	ret: HelpCountResult,
	tapPlan: TapPlan,
	simulation: HelpCountSimulation,
) {
	switch (tapPlan.type) {
		case "none":
			return;
		case "snacking":
			ret.total.all += tapPlan.helpCount;
			ret.total.sneakySnacking += tapPlan.helpCount;
			ret.berryHelpCount += tapPlan.helpCount;
			ret.berryCount = ret.berryHelpCount * ret.berryCountPerSneakySnacking;
			ret.berrySneakySnackingCount = ret.berryHelpCount;
			return;
		case "alwaysTap":
			addAlwaysTapHelps(ret, tapPlan.helpCount);
			return;
		case "periodicTap":
			applyPeriodicTap(
				ret,
				tapPlan.helpCounts,
				tapPlan.countWakeupSkillCount,
				simulation,
			);
			return;
	}
}

/**
 * Add helps of periodic tap simulation to the HelpCountResult
 * (except skill count).
 * @param ret HelpCountResult object.
 * @param helpCounts Help count for each tap.
 * @param countWakeupSkillCount Whether to store skill probability after wakeup.
 * @param simulation HelpCountSimulation object.
 */
function applyPeriodicTap(
	ret: HelpCountResult,
	helpCounts: number[],
	countWakeupSkillCount: boolean,
	simulation: HelpCountSimulation,
) {
	for (const helpCount of helpCounts) {
		const result = simulation.compute(helpCount, ret.overallSkillRate);
		ret.total.all += helpCount;
		ret.total.normal += result.normalHelpCount;
		ret.total.sneakySnacking += result.sneakySnackingCount;
		ret.berryCount += result.berryCount;
		ret.berryNormalHelpCount += result.normalHelpCount * ret.berryRate;
		ret.berrySneakySnackingCount += result.sneakySnackingCount;
		ret.eventItemHelpCount += result.eventItemHelpCount;
		ret.eventItemCount += result.eventItemCount;

		const ingHelpCount = result.normalHelpCount * ret.ingRate;
		ret.ingHelpCount += ingHelpCount;
		ret.ingredients.forEach((ingredient, index) => {
			ingredient.count += result.ingredientCount[index];
			ingredient.helpCount +=
				(ingHelpCount / ret.ingSlotCount) * ingredient.slots.length;
			ingredient.slots.forEach((slot) => {
				ingredient.overflowCount += result.overflowIngsPerSlot[slot.index];
			});
		});

		if (countWakeupSkillCount) {
			ret.skillProbabilityAfterWakeup.once = result.skillOnce;
			ret.skillProbabilityAfterWakeup.twice = result.skillTwice;
		}
	}
	ret.berryHelpCount = ret.berryNormalHelpCount + ret.berrySneakySnackingCount;
}

/**
 * Calculate the skill count for the plan.
 *
 * @param plan Help count plan.
 * @param simulation HelpCountSimulation object.
 * @param skillRate Overall skill rate (with pity proc if enabled).
 * @returns Skill count (count rate is multiplied).
 */
export function calculateSkillCountFromPlan(
	plan: HelpCountPlan,
	simulation: HelpCountSimulation,
	skillRate: number,
): number {
	let skillCount = 0;
	for (const tapPlan of [plan.awake, plan.asleep]) {
		if (tapPlan.type === "alwaysTap" && tapPlan.countSkill) {
			skillCount += tapPlan.helpCount * skillRate;
		} else if (tapPlan.type === "periodicTap" && !tapPlan.sneakySnacking) {
			for (const helpCount of tapPlan.helpCounts) {
				skillCount += simulation.computeSkillCount(helpCount, skillRate);
			}
		}
	}
	return plan.countRate > 1 ? skillCount * plan.countRate : skillCount;
}

/**
 * Add always tap help to HelpCountResult (except skill count).
 * @param ret HelpCountResult to be added.
 * @param helpCount The number of helps.
 */
function addAlwaysTapHelps(ret: HelpCountResult, helpCount: number) {
	// total
	ret.total.all += helpCount;
	ret.total.normal += helpCount;

	// berry
	const berryHelpCount = helpCount * ret.berryRate;
	ret.berryHelpCount += berryHelpCount;
	ret.berryCount += berryHelpCount * ret.berryCountPerNormalHelp;
	ret.berryNormalHelpCount += berryHelpCount;

	// big berry (normal help only)
	const eventItemRate = ret.inventoryBonus.eventItemRate ?? 0;
	const eventItemCount = ret.inventoryBonus.eventItemCount ?? 0;
	if (eventItemRate > 0 && eventItemCount > 0) {
		const eventItemHelpCount = helpCount * eventItemRate;
		ret.eventItemHelpCount += eventItemHelpCount;
		ret.eventItemCount += eventItemHelpCount * eventItemCount;
	}

	// ingredient
	const ingHelpCount = helpCount * ret.ingRate;
	ret.ingHelpCount += ingHelpCount;
	for (const ing of ret.ingredients) {
		const helpCount = (ingHelpCount / ret.ingSlotCount) * ing.slots.length;
		ing.helpCount += helpCount;
		ing.count += helpCount * ing.countPerHelp;
	}
}

/**
 * Calculate the elapsed time (in seconds) when the next help will complete.
 *
 * @param efficiencies - Efficiency event list (start/end in minutes since wake up).
 * @param elapsed - Help start time in seconds since wake up.
 * @param baseFreq - Base help frequency in seconds.
 * @returns Elapsed time in seconds when the next help completes.
 */
export function calculateNextHelpElapsed(
	efficiencies: EfficiencyEvent[],
	elapsed: number,
	baseFreq: number,
): number {
	const elapsedMin = elapsed / 60;
	const event = efficiencies.find(
		(e) => e.start <= elapsedMin && elapsedMin < e.end,
	);
	const frequencyRate = event?.frequencyRate ?? 1;
	return elapsed + baseFreq * frequencyRate;
}

/** Result of calculateHelpCountInInterval(). */
export type HelpCountInIntervalResult = {
	/** Number of complete helps within the interval (integer) */
	count: number;
	/** Fractional progress toward the next help (0 to <1) */
	fractionalCount: number;
	/** Seconds past the interval end when the next help would complete */
	overflowSeconds: number;
	/** Help start time of the next (incomplete) help, in seconds since wake up */
	elapsed: number;
};

/**
 * Calculate the number of helps that occur within a given time interval.
 *
 * @param efficiencies - Efficiency event list (start/end in minutes since wake up).
 * @param elapsed - Help start time in seconds since wake up.
 * @param baseFreq - Base help frequency in seconds.
 * @param interval - Time window in seconds.
 * @returns Help count breakdown for the interval.
 */
export function calculateHelpCountInInterval(
	efficiencies: EfficiencyEvent[],
	elapsed: number,
	baseFreq: number,
	interval: number,
): HelpCountInIntervalResult {
	const endTime = elapsed + interval;
	let currentElapsed = elapsed;
	let count = 0;

	while (true) {
		const nextElapsed = calculateNextHelpElapsed(
			efficiencies,
			currentElapsed,
			baseFreq,
		);
		if (nextElapsed <= endTime) {
			count++;
			currentElapsed = nextElapsed;
		}
		if (nextElapsed >= endTime) {
			const helpDuration = nextElapsed - currentElapsed;
			const fractionalCount =
				helpDuration === 0 ? 0 : (endTime - currentElapsed) / helpDuration;
			const overflowSeconds = nextElapsed - endTime;
			return {
				count,
				fractionalCount,
				overflowSeconds,
				elapsed: currentElapsed,
			};
		}
	}
}

/**
 * Calculate the number of helps per tap interval over a total duration.
 *
 * @param efficiencies - Efficiency event list (start/end in minutes since wake up).
 * @param elapsed - Help start time in seconds since wake up.
 * @param baseFreq - Base help frequency in seconds.
 * @param tapInterval - Length of each tap interval in seconds.
 * @param duration - Total duration in seconds.
 * @returns Array of help counts per tap. The last element may be fractional.
 *   Taps with zero completed helps are omitted from the array.
 */
export function calculateHelpCountPerTap(
	efficiencies: EfficiencyEvent[],
	elapsed: number,
	baseFreq: number,
	tapInterval: number,
	duration: number,
): number[] {
	if (tapInterval <= 0) {
		throw new Error("tap interval must be positive");
	}

	// Absolute seconds of the end of the duration
	const endTime = elapsed + duration;
	// Start of the next calculateHelpCountInInterval segment, or the time the
	// in-progress overflow help completes.
	let segmentStart = elapsed;
	// 1 if an overflow help from the previous tap is still in progress; 0 otherwise.
	let pendingHelp = 0;
	// Start time of the currently in-progress overflow help (for fractional calculation).
	let inProgressHelpStart = elapsed;
	let tapEnd = elapsed + tapInterval;
	const ret: number[] = [];

	while (true) {
		const isLast = tapEnd >= endTime;
		const segmentEnd = isLast ? endTime : tapEnd;

		// The in-progress overflow help hasn't completed by segmentEnd yet.
		if (segmentStart > segmentEnd) {
			if (isLast) {
				// Push fractional progress of the overflow help through the last segment.
				const helpDuration = segmentStart - inProgressHelpStart;
				const fractional =
					helpDuration > 0
						? (segmentEnd - inProgressHelpStart) / helpDuration
						: 0;
				if (fractional > 0) {
					ret.push(fractional);
				}
				break;
			}
			// This tap is empty (overflow help still running); skip to next tap.
			tapEnd += tapInterval;
			continue;
		}

		const result = calculateHelpCountInInterval(
			efficiencies,
			segmentStart,
			baseFreq,
			segmentEnd - segmentStart,
		);
		const count = pendingHelp + result.count;

		if (isLast) {
			const total = count + result.fractionalCount;
			if (total > 0) {
				ret.push(total);
			}
			break;
		}

		// Handle overflow help
		inProgressHelpStart = result.elapsed;
		if (result.overflowSeconds > 0) {
			pendingHelp = 1;
			segmentStart = tapEnd + result.overflowSeconds;
		} else {
			pendingHelp = 0;
			segmentStart = tapEnd;
		}

		if (count > 0) {
			ret.push(count);
		}
		tapEnd += tapInterval;
	}

	return ret;
}

/** Result of HelpCountSimulation.compute(). */
export type HelpCountSimulationResult = {
	/** Expected number of normal helps (not sneaky snacking) */
	normalHelpCount: number;
	/** Expected number of helps where inventory was already full */
	sneakySnackingCount: number;
	/** Expected total berry count */
	berryCount: number;
	/** Expected total event item (e.g. big berry) help count */
	eventItemHelpCount: number;
	/** Expected total event item (e.g. big berry) count */
	eventItemCount: number;
	/** Expected ingredient counts per ingredient kind index */
	ingredientCount: number[];
	/** Expected overflow ingredient count per slot index (0=ing1, 1=ing2, 2=ing3) */
	overflowIngsPerSlot: number[];
	/**
	 * Probability that skill triggered exactly once across normalHelpCount helps.
	 * For non-Skills/non-All specialty, this is P(at least 1 trigger).
	 */
	skillOnce: number;
	/**
	 * Probability that skill triggered twice or more across normalHelpCount helps.
	 * 0 for non-Skills/non-All specialty.
	 */
	skillTwice: number;
};

/**
 * Simulates inventory state transitions to compute expected sneaky snacking
 * count and expected item counts after N help actions.
 *
 * State is the used inventory space (berries + big berries + ingredients).
 * The probability of each outcome does not depend on what is in the
 * inventory, and the space left is the only thing that limits what a help
 * can add, so the used space is enough to drive the transitions.
 * The expected count of each item (berry, big berry, each ingredient) is
 * accumulated from what every transition adds, weighted by the probability
 * of the transition.
 *
 * The sneaky snacking count is derived from the cumulative probability
 * of the inventory being full at each step.
 *
 * Intermediate DP states are cached so that calling `compute(n)` for
 * increasing `n` values extends from the previous computation.
 */
export class HelpCountSimulation {
	/**
	 * Probability distribution of the used inventory space after the latest
	 * computed step: `state[u]` is the probability that `u` slots are used and
	 * the inventory is not full yet (0 <= u < carryLimit).
	 */
	private state: number[];
	/** Probability that inventory is full by step i. */
	private cumulativeFullProb: number[];
	/**
	 * Expected berry count brought by normal helps by step i.
	 * (big berries and sneaky snacking are not included)
	 */
	private cumulativeBerryExpected: number[];
	/**
	 * Expected count of ingredient kind `j` brought by normal helps by step `i`.
	 *
	 * (ex) `cumulativeIngExpected[5][0]` is the expected count
	 * of ingredient A by step 5.
	 */
	private cumulativeIngExpected: number[][];
	/** Expected number of normal helps where the event item was picked up, by step i. */
	private cumulativeEventItemHelpCount: number[];
	/** Expected number of event items brought, by step i. */
	private cumulativeEventItemCount: number[];
	/** Maximum inventory capacity. */
	private carryLimit: number;
	/** Possible outcomes per help action. */
	private bagUsage: BagUsagePerHelpDetailItem[];
	/** Event item type */
	private eventItemType: "bigBerry" | "extraIng" | "none";
	/** Probability that the event item is picked up along with a help. */
	private eventItemRate: number;
	/** Number of event items picked up at once. */
	private eventItemCount: number;
	/** The number of berries obtained from sneaky snacking. */
	private sneakySnackingBerryCount: number;
	/**
	 * Number of distinct ingredient kinds (1, 2, or 3).
	 *
	 * (ex) If the Pokémon has only 2 ingredient types (ABB),
	 * this value is set to 2.
	 * (ex) If the Pokémon has only 1 ingredient types (AAA),
	 * this value is set to 1.
	 */
	private numIngredientKinds: number;
	/** Cumulative overflow per ingredient slot at each step. */
	private cumulativeOverflowIngSlots: number[][];
	/** Skill trigger rate per help. */
	private skillRate: number;
	/** Whether the Pokémon is Skills or All specialty (enables exact-once/twice split). */
	private isSkillSpecialty: boolean;
	/** Cached results of computeN() by skill rate and help count. */
	private readonly resultCache = new Map<
		number, // skillRate
		Map<number, HelpCountSimulationResult>
	>();

	/**
	 * Initializes the simulation with carry limit, ingredient index mapping,
	 * possible outcomes per help action, and the initial DP state.
	 *
	 * @param iv - PokemonIv instance providing carry limit and item rates.
	 * @param isGoodCampTicketSet - Whether the good camp ticket bonus (1.2x carry) is active.
	 * @param skillRate - Skill trigger rate per help.
	 * @param bonus - Optional inventory bonuses from events and expert mode.
	 */
	constructor(
		iv: PokemonIv,
		isGoodCampTicketSet?: boolean,
		skillRate?: number,
		bonus?: Partial<InventoryBonus>,
	) {
		// calculate carryLimit
		this.carryLimit = Math.ceil(
			(iv.carryLimit + (bonus?.carryLimitAdd ?? 0)) *
				(bonus?.carryLimitMul ?? 1) *
				(isGoodCampTicketSet ? 1.2 : 1),
		);

		// Initialize ingNameToIndex
		this.bagUsage = iv.getBagUsagePerHelpDetail(bonus);
		this.numIngredientKinds = Math.max(
			...this.bagUsage.map((usage) => usage.ingKindIndex + 1),
		);
		const numSlots = Math.max(
			...this.bagUsage.map((usage) => usage.ingSlotIndex + 1),
		);

		// Initialize event item
		this.eventItemType = bonus?.eventItemType ?? "none";
		this.eventItemRate = bonus?.eventItemRate ?? 0;
		this.eventItemCount = bonus?.eventItemCount ?? 0;

		// Initialize sneaky snacking berry count
		// If the berry bonus is active, we consider that the berry count
		// from sneaky snacking is not increased by the bonus.
		this.sneakySnackingBerryCount = iv.berryCount;

		// Initialize skill fields
		this.skillRate = skillRate ?? iv.skillRate;
		this.isSkillSpecialty = iv.isSkillSpecialty;

		// Initialize state: nothing in the inventory
		this.state = Array.from<number>({ length: this.carryLimit }).fill(0);
		this.state[0] = 1.0;

		// Initialize cummulative arrays
		this.cumulativeFullProb = [0];
		this.cumulativeBerryExpected = [0];
		this.cumulativeIngExpected = [
			Array.from<number>({ length: this.numIngredientKinds }).fill(0),
		];
		this.cumulativeEventItemHelpCount = [0];
		this.cumulativeEventItemCount = [0];
		this.cumulativeOverflowIngSlots = [
			Array.from<number>({ length: numSlots }).fill(0),
		];
	}

	/**
	 * Compute simulation results after `n` help actions.
	 *
	 * The result for integer `n` is cached,
	 * so the returned object must not be modified.
	 *
	 * @param n - Number of help actions to simulate.
	 * @param skillRate - Skill trigger rate per help
	 *   (defaults to the rate given to the constructor).
	 * @returns Expected sneaky snacking count and expected ingredient counts.
	 */
	compute(
		n: number,
		skillRate: number = this.skillRate,
	): HelpCountSimulationResult {
		// Handle integer n
		if (Number.isInteger(n)) {
			return this.computeNCached(n, skillRate);
		}

		// Handle non-integer n via linear interpolation
		const nFloor = Math.floor(n);
		const nCeil = Math.ceil(n);
		const frac = n - nFloor;
		const lo = this.computeNCached(nFloor, skillRate);
		const hi = this.computeNCached(nCeil, skillRate);
		const lerp = (a: number, b: number) => a + (b - a) * frac;
		return {
			normalHelpCount: lerp(lo.normalHelpCount, hi.normalHelpCount),
			sneakySnackingCount: lerp(lo.sneakySnackingCount, hi.sneakySnackingCount),
			berryCount: lerp(lo.berryCount, hi.berryCount),
			eventItemHelpCount: lerp(lo.eventItemHelpCount, hi.eventItemHelpCount),
			eventItemCount: lerp(lo.eventItemCount, hi.eventItemCount),
			ingredientCount: lo.ingredientCount.map((v, i) =>
				lerp(v, hi.ingredientCount[i]),
			),
			overflowIngsPerSlot: lo.overflowIngsPerSlot.map((v, i) =>
				lerp(v, hi.overflowIngsPerSlot[i]),
			),
			skillOnce: lerp(lo.skillOnce, hi.skillOnce),
			skillTwice: lerp(lo.skillTwice, hi.skillTwice),
		};
	}

	/**
	 * Compute the expected skill count after `n` help actions.
	 *
	 * This returns the same value as
	 * `compute(n).skillOnce + compute(n).skillTwice * 2`
	 * without creating the whole result for non-integer `n`.
	 *
	 * @param n - Number of help actions to simulate.
	 * @param skillRate - Skill trigger rate per help.
	 * @returns Expected skill count.
	 */
	computeSkillCount(n: number, skillRate: number): number {
		if (Number.isInteger(n)) {
			const result = this.computeNCached(n, skillRate);
			return result.skillOnce + result.skillTwice * 2;
		}

		const nFloor = Math.floor(n);
		const frac = n - nFloor;
		const lo = this.computeNCached(nFloor, skillRate);
		const hi = this.computeNCached(Math.ceil(n), skillRate);
		const lerp = (a: number, b: number) => a + (b - a) * frac;
		return (
			lerp(lo.skillOnce, hi.skillOnce) + lerp(lo.skillTwice, hi.skillTwice) * 2
		);
	}

	/**
	 * Cached version of computeN().
	 *
	 * @param n - Number of help actions to simulate (integer).
	 * @param skillRate - Skill trigger rate per help.
	 * @returns Expected sneaky snacking count and expected ingredient counts.
	 */
	private computeNCached(
		n: number,
		skillRate: number,
	): HelpCountSimulationResult {
		let cache = this.resultCache.get(skillRate);
		if (cache === undefined) {
			cache = new Map();
			this.resultCache.set(skillRate, cache);
		}
		let result = cache.get(n);
		if (result === undefined) {
			result = this.computeN(n, skillRate);
			cache.set(n, result);
		}
		return result;
	}

	/**
	 * Compute simulation results after `n` help actions. (integer version)
	 *
	 * @param n - Number of help actions to simulate (integer).
	 * @param skillRate - Skill trigger rate per help.
	 * @returns Expected sneaky snacking count and expected ingredient counts.
	 */
	private computeN(n: number, skillRate: number): HelpCountSimulationResult {
		// Extend computation if needed
		while (this.cumulativeFullProb.length <= n) {
			this.computeStep();
		}

		// Calculate expected sneaky snacking: sum of P(full after step i) for i=0..n-1
		let sneakySnackingCount = 0;
		for (let i = 0; i < n; i++) {
			sneakySnackingCount += this.cumulativeFullProb[i];
		}

		// Calculate expected berries (big berries are not included)
		// = berries from normal helps + berries from sneaky snacking
		const berryCount =
			this.cumulativeBerryExpected[n] +
			sneakySnackingCount * this.sneakySnackingBerryCount;

		const { skillOnce, skillTwice } = this.calculateSkillProbability(
			n,
			skillRate,
		);

		return {
			normalHelpCount: n - sneakySnackingCount,
			sneakySnackingCount,
			berryCount,
			eventItemHelpCount: this.cumulativeEventItemHelpCount[n],
			eventItemCount: this.cumulativeEventItemCount[n],
			ingredientCount: [...this.cumulativeIngExpected[n]],
			overflowIngsPerSlot: [...this.cumulativeOverflowIngSlots[n]],
			skillOnce,
			skillTwice,
		};
	}

	/**
	 * Extends the DP by one step, applying every possible outcome to each
	 * used inventory space and accumulating full-inventory probabilities and
	 * the expected item counts added by the helps into the cumulative arrays.
	 */
	private computeStep(): void {
		const stepIndex = this.cumulativeFullProb.length;
		const prevCumulativeOverflow =
			this.cumulativeOverflowIngSlots[stepIndex - 1];

		const nextState = Array.from<number>({ length: this.carryLimit }).fill(0);
		let newFullProb = 0;
		let newBerry = 0;
		const newIng = Array.from<number>({
			length: this.numIngredientKinds,
		}).fill(0);
		let newEventItemHelpProb = 0;
		let newEventItemCount = 0;
		const newOverflowIngSlots = Array.from<number>({
			length: prevCumulativeOverflow.length,
		}).fill(0);

		for (let used = 0; used < this.carryLimit; used++) {
			const prob = this.state[used];
			if (prob === 0) {
				continue;
			}

			// Apply each outcome
			for (const usage of this.bagUsage) {
				const transitionProb = prob * usage.p;
				let newUsed = used;

				if (usage.name === "berry") {
					newBerry += usage.count * transitionProb;
					newUsed += usage.count;
				} else {
					// Ingredient: cap added amount so total doesn't exceed carryLimit
					const space = this.carryLimit - used;
					const addCount = Math.min(usage.count, space);
					const overflow = usage.count - addCount;
					if (overflow > 0) {
						newOverflowIngSlots[usage.ingSlotIndex] +=
							overflow * transitionProb;
					}
					newIng[usage.ingKindIndex] += addCount * transitionProb;
					newUsed += addCount;
				}

				// Event item: picked up along with the berry or ingredient of this
				// help. They occupy the inventory, and the ones over the carry limit
				// are not brought.
				let eventItemProb = 0;
				if (this.eventItemType === "bigBerry") {
					eventItemProb = transitionProb * this.eventItemRate;
				} else if (
					this.eventItemType === "extraIng" &&
					usage.name !== "berry"
				) {
					eventItemProb = transitionProb;
				}
				const noEventItemProb = transitionProb - eventItemProb;

				// Without big berry
				if (newUsed < this.carryLimit) {
					nextState[newUsed] += noEventItemProb;
				} else {
					// Inventory becomes full
					newFullProb += noEventItemProb;
				}

				// With big berry
				const bigBerrySpace = Math.max(0, this.carryLimit - newUsed);
				const bigBerryCount = Math.min(this.eventItemCount, bigBerrySpace);
				if (bigBerryCount > 0) {
					newEventItemHelpProb += eventItemProb;
					newEventItemCount += bigBerryCount * eventItemProb;
				}
				const usedWithBigBerry = newUsed + bigBerryCount;
				if (usedWithBigBerry < this.carryLimit) {
					nextState[usedWithBigBerry] += eventItemProb;
				} else {
					// Inventory becomes full
					newFullProb += eventItemProb;
				}
			}
		}

		this.state = nextState;
		this.cumulativeFullProb.push(
			this.cumulativeFullProb[stepIndex - 1] + newFullProb,
		);
		this.cumulativeBerryExpected.push(
			this.cumulativeBerryExpected[stepIndex - 1] + newBerry,
		);
		this.cumulativeIngExpected.push(
			this.cumulativeIngExpected[stepIndex - 1].map(
				(v: number, i: number) => v + newIng[i],
			),
		);
		this.cumulativeOverflowIngSlots.push(
			prevCumulativeOverflow.map(
				(v: number, i: number) => v + newOverflowIngSlots[i],
			),
		);
		this.cumulativeEventItemHelpCount.push(
			this.cumulativeEventItemHelpCount[stepIndex - 1] + newEventItemHelpProb,
		);
		this.cumulativeEventItemCount.push(
			this.cumulativeEventItemCount[stepIndex - 1] + newEventItemCount,
		);
	}

	/**
	 * Calculates exact skill trigger probabilities after `n` help actions by
	 * weighting the binomial formula over the distribution of normalHelpCount
	 * derived from `cumulativeFullProb`.
	 *
	 * @param n - Number of help actions (must already be computed).
	 * @param p - Skill trigger rate per help.
	 */
	private calculateSkillProbability(
		n: number,
		p: number,
	): {
		skillOnce: number;
		skillTwice: number;
	} {
		let skillOnce = 0;
		let skillTwice = 0;

		// For k  < n-1, P(normalHelpCount = k) =
		//     cumulativeFullProb[k] - cumulativeFullProb[k-1]
		for (let k = 1; k < n; k++) {
			const prob = this.cumulativeFullProb[k] - this.cumulativeFullProb[k - 1];
			if (prob === 0) {
				continue;
			}
			const skillNoneK = (1 - p) ** k;
			if (this.isSkillSpecialty) {
				const onceK = k * p * (1 - p) ** (k - 1);
				skillOnce += prob * onceK;
				skillTwice += prob * (1 - skillNoneK - onceK);
			} else {
				skillOnce += prob * (1 - skillNoneK);
			}
		}

		// For n: P(normalHelpCount = n) = 1 - cumulativeFullProb[n-1]
		const probNormalN = n > 0 ? 1 - this.cumulativeFullProb[n - 1] : 1;
		if (probNormalN > 0) {
			const skillNoneN = (1 - p) ** n;
			if (this.isSkillSpecialty) {
				const onceN = n * p * (1 - p) ** (n - 1);
				skillOnce += probNormalN * onceN;
				skillTwice += probNormalN * (1 - skillNoneN - onceN);
			} else {
				skillOnce += probNormalN * (1 - skillNoneN);
			}
		}
		return { skillOnce, skillTwice: Math.max(0, skillTwice) };
	}
}
