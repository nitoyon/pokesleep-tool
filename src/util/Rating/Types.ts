/** Rating of a single metric (berry, ingredient or skill). */
export interface RatingValue {
	/** Expected amount in the period (berries, ingredients or skill count). */
	value: number;
	/**
	 * Percentage of all individuals whose amount is greater than or equal to
	 * this individual's amount (0 < topPercent <= 100).
	 */
	topPercent: number;
}

/** Result of {@link PokemonRating.calculate}. */
export interface RatingResult {
	berry: RatingValue;
	ingredient: RatingValue;
	skill: RatingValue;
	/** Berry rate per help */
	berryRate: number;
	/** Ingredient rate per help */
	ingRate: number;
	/** Skill rate per help */
	skillRate: number;
}

/** Amount of berries, ingredients and skills for an individual. */
export interface Amount {
	berry: number;
	ingredient: number;
	skill: number;
}
