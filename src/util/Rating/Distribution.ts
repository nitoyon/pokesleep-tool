/** Amount of individuals and their probability. */
export interface Distribution {
	values: Float64Array;
	weights: Float64Array;
}

/** Distribution of the amount over all individuals. */
export interface RatingDistribution {
	berry: Distribution;
	ingredient: Distribution;
	skill: Distribution;
}

/**
 * Returns the percentage of individuals whose value is greater than or
 * equal to the given value.
 */
export function getTopPercent(dist: Distribution, value: number): number {
	// Treat values with tiny floating point error as the same value
	const threshold = value - 1e-9 * Math.max(1, Math.abs(value));
	let sum = 0;
	for (let i = 0; i < dist.values.length; i++) {
		if (dist.values[i] >= threshold) {
			sum += dist.weights[i];
		}
	}
	return Math.min(100, sum * 100);
}
