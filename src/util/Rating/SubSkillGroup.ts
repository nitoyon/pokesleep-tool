import SubSkill, { type SubSkillType } from "../SubSkill";
import SubSkillList from "../SubSkillList";

/**
 * Sub-skills that affect the amount of berries, ingredients or skills.
 *
 * Other sub-skills (EXP bonus, Dream Shard bonus, Skill Level Up) don't
 * change the amount, so individuals that differ only in them are
 * grouped together.
 */
const relevantSubSkillNames: SubSkillType[] = [
	"Helping Speed M",
	"Helping Speed S",
	"Helping Bonus",
	"Berry Finding S",
	"Ingredient Finder M",
	"Ingredient Finder S",
	"Skill Trigger M",
	"Skill Trigger S",
	"Inventory Up L",
	"Inventory Up M",
	"Inventory Up S",
	"Energy Recovery Bonus",
];

/** Number of sub-skill slots unlocked at the given level. */
export function getActiveSubSkillSlotCount(level: number): number {
	return [10, 25, 50, 70, 80].filter((x) => level >= x).length;
}

function combination(n: number, k: number): number {
	if (k < 0 || k > n) {
		return 0;
	}
	let ret = 1;
	for (let i = 0; i < k; i++) {
		ret = (ret * (n - i)) / (i + 1);
	}
	return ret;
}

/**
 * Effects of the active sub-skills that change the amount.
 */
export interface SubSkillFeature {
	/** Sum of helping speed (0-3) */
	helpingSpeed: number;
	/** Has Helping Bonus (0 or 1) */
	helpingBonus: number;
	/** Has Berry Finding S (0 or 1) */
	berryFinding: number;
	/** Sum of ingredient finder (0-3) */
	ingredientFinder: number;
	/** Sum of skill trigger (0-3) */
	skillTrigger: number;
	/** Sum of inventory up (0-6) */
	inventory: number;
	/** Has Energy Recovery Bonus (0 or 1) */
	energyRecovery: number;
}

export function getSubSkillFeature(skills: SubSkill[]): SubSkillFeature {
	const has = (name: SubSkillType) =>
		skills.some((x) => x.name === name) ? 1 : 0;
	return {
		helpingSpeed: skills.reduce((p, c) => p + c.helpingSpeed, 0),
		helpingBonus: has("Helping Bonus"),
		berryFinding: has("Berry Finding S"),
		ingredientFinder: skills.reduce((p, c) => p + c.ingredientFinder, 0),
		skillTrigger: skills.reduce((p, c) => p + c.skillTrigger, 0),
		inventory: skills.reduce((p, c) => p + c.inventory, 0),
		energyRecovery: has("Energy Recovery Bonus"),
	};
}

/** A group of sub-skill combinations that yield the same amount. */
export interface SubSkillGroup extends SubSkillFeature {
	/** Representative sub-skills of this group */
	subSkills: SubSkillList;
	/** Probability of this group */
	weight: number;
}

/**
 * Enumerate groups of active sub-skills at the given level.
 *
 * All sub-skill combinations (5 distinct sub-skills out of 17) are assumed
 * to be equally likely. Since only the unlocked `k` slots matter, the set of
 * active sub-skills is uniformly distributed over the k-subsets of all
 * sub-skills. A subset is identified by the relevant sub-skills it
 * contains; the rest are filled with irrelevant sub-skills.
 *
 * @param level The level of the Pokémon.
 * @returns Groups of sub-skills and their probability (sum is 1).
 */
export function enumerateSubSkillGroups(level: number): SubSkillGroup[] {
	const all = SubSkill.allSubSkillNames;
	const relevant = relevantSubSkillNames.map((x) => new SubSkill(x));
	const irrelevantCount = all.length - relevant.length;
	const k = getActiveSubSkillSlotCount(level);
	const total = combination(all.length, k);

	// Group by the feature (ex: Inventory Up S + M is the same as L)
	const groups = new Map<string, SubSkillGroup>();
	for (let mask = 0; mask < 1 << relevant.length; mask++) {
		const skills = relevant.filter((_, i) => (mask & (1 << i)) !== 0);
		const weight = combination(irrelevantCount, k - skills.length) / total;
		if (weight === 0) {
			continue;
		}

		const feature = getSubSkillFeature(skills);
		const key = Object.values(feature).join(",");
		const group = groups.get(key);
		if (group !== undefined) {
			group.weight += weight;
			continue;
		}
		const [lv10, lv25, lv50, lv70, lv80] = skills;
		groups.set(key, {
			...feature,
			subSkills: new SubSkillList({ lv10, lv25, lv50, lv70, lv80 }),
			weight,
		});
	}
	return [...groups.values()];
}
