import { clamp } from "../../../util/NumberUtil";
import { advanceHelpSchedule } from "../Help/Help";
import { getEnergy, setEnergy } from "../TeamEnergy";
import type { SimulationEvent, TeamContext } from "../Types";
import { phaseBoundarySec } from "./SleepBoundary";

/**
 * Fires at each sleep/wake boundary for all members simultaneously.
 * All members share the same sleep schedule; sleepRecovery is read per-member
 * from sim.members at apply time.
 *
 * A period shorter than a day ends before the wake boundary, so the wake-up is
 * applied at the end of the period instead. Energy is carried over to the next
 * iteration, which must start with the energy of a team that has just woken up.
 */
export class SleepRecoverEvent implements SimulationEvent {
	constructor(
		private readonly sleepTimeSec: number,
		private readonly dayLengthSec: number,
		private readonly periodSec: number,
	) {}

	private get isShorterThanDay(): boolean {
		return this.periodSec < this.dayLengthSec;
	}

	next(currentSec: number, sim: TeamContext): number {
		if (this.isShorterThanDay && currentSec >= this.periodSec) {
			return Number.POSITIVE_INFINITY;
		}

		const { sleeping } = sim.teamProgress;
		const boundarySec = phaseBoundarySec(
			currentSec,
			sleeping,
			this.sleepTimeSec,
			this.dayLengthSec,
		);
		return this.isShorterThanDay
			? Math.min(boundarySec, this.periodSec)
			: boundarySec;
	}

	apply(sec: number, sim: TeamContext): void {
		const { teamProgress } = sim;
		const isPeriodEnd = this.isShorterThanDay && sec === this.periodSec;
		if (!isPeriodEnd && !teamProgress.sleeping) {
			// entering sleep
			teamProgress.sleeping = true;
		} else {
			// waking up
			teamProgress.sleeping = false;
			this.wakeUpMembers(sec, sim);

			if (sim.nightCapPikachu) {
				const ncp = sim.nightCapPikachu;
				const spin = sim.teamProfile.param.ncpSpin;
				const berryCount =
					spin === 0 ? 0 : Math.floor(Math.min(spin, 32) / 8) * 2 + 6;
				ncp.progress.berryStrength += berryCount * ncp.progress.berry1Strength;
			}
		}
	}

	private wakeUpMembers(sec: number, sim: TeamContext): void {
		for (let i = 0; i < sim.members.length; i++) {
			const { profile, progress } = sim.members[i];

			progress.pendingHelp += advanceHelpSchedule(progress, profile, sec);
			const energy = getEnergy(sim, i, sec);

			// New day: Berry Burst (Disguise) may Great Success again.
			progress.disguiseGreatSuccess = false;

			// Already be above wakeMax upon waking, don't apply
			if (profile.wakeMax < energy) {
				setEnergy(sim, i, sec, energy);
				continue;
			}

			// Apply sleep recovery
			const newEnergy = clamp(
				0,
				energy + profile.sleepRecovery,
				profile.wakeMax,
			);
			setEnergy(sim, i, sec, newEnergy);
		}
	}
}
