import Nature from "../Nature";

/** Effects of the nature that change the amount (0: down, 1: none, 2: up) */
export interface NatureFeature {
	speed: number;
	ingredient: number;
	skill: number;
	energy: number;
}

export function getNatureFeature(nature: Nature): NatureFeature {
	const toIndex = (factor: number, upIsLarger: boolean) =>
		factor === 1 ? 1 : factor > 1 === upIsLarger ? 2 : 0;
	return {
		// speed of help factor is smaller when the speed is up
		speed: toIndex(nature.speedOfHelpFactor, false),
		ingredient: toIndex(nature.ingredientFindingFactor, true),
		skill: toIndex(nature.mainSkillChanceFactor, true),
		energy: toIndex(nature.energyRecoveryFactor, true),
	};
}

/** A group of natures that yield the same amount. */
export interface NatureGroup extends NatureFeature {
	/** Representative nature of this group */
	nature: Nature;
	/** Probability of this group */
	weight: number;
}

/**
 * Enumerate groups of natures.
 *
 * Natures that have the same effect on speed, ingredient, skill and
 * energy recovery are grouped together (EXP gains doesn't matter).
 *
 * @returns Groups of natures and their probability (sum is 1).
 */
export function enumerateNatureGroups(): NatureGroup[] {
	const natures = Nature.allNatures;
	const groups = new Map<string, NatureGroup>();
	for (const nature of natures) {
		const feature = getNatureFeature(nature);
		const key = Object.values(feature).join(",");
		const group = groups.get(key);
		if (group !== undefined) {
			group.weight += 1 / natures.length;
		} else {
			groups.set(key, { ...feature, nature, weight: 1 / natures.length });
		}
	}
	return [...groups.values()];
}
