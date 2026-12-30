export type Phase = 0 | 1 | 2 | 3 | 4;

/** Which arches each bell turns, a quarter at a time. */
export const RINGS = [[0], [0, 1], [1, 2]];
export const START_TURNS = [1, 1, -1];
export const START_PEARLS = [.17, .85];
export const TUNED = [.69, .32];
export const CATCH = .035;
/** Degrees of anticlockwise winding that empty the nave. */
export const UNWIND = 540;

// Shared by the DOM hit areas and the 3D rig, as fractions of the stage.
export const BELL_AT = [[.2, .37], [.5, .3], [.8, .37]];
export const STRING_AT = [.585, .7];
export const CLOCK_AT = [.5, .5];

export const detune = (v: number, i: number) => Math.min(1, Math.abs(v - TUNED[i]) / .52);
export const aligned = (turns: number[]) => turns.every(t => t % 4 === 0);

export type Snapshot = {
  phase: Phase;
  turns: number[];
  pearls: number[];
  angle: number;
  hover: number;
  active: boolean;
};
