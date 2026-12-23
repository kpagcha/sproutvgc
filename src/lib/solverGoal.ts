import type { OpponentUnknowns } from '@/lib/damageReverse'

// The damage solver's goals, the question it asks: the opponent's build (what fits the hits seen) or your spread (what
// yours needs for the outcomes wanted). Which one it is follows from what's worked out: anything of yours, your spread.
// What's unknown of each side is set in one place under the question (`SolverGoal`'s rows), each goal starting from
// its defaults here.

export type GoalPart = keyof OpponentUnknowns
export type GoalSide = 'a' | 'b'
export const GOAL_PARTS: readonly GoalPart[] = ['nature', 'item', 'points']
export const NOTHING: OpponentUnknowns = { nature: false, item: false, points: false }
export const EVERYTHING: OpponentUnknowns = { nature: true, item: true, points: true }
export const GOALS = {
  build: { a: NOTHING, b: EVERYTHING },
  need: { a: { nature: true, item: false, points: true }, b: EVERYTHING },
} as const
export type Goal = keyof typeof GOALS
export const GOAL_OPTIONS = ['build', 'need'] as const

/** Whether anything of a side is worked out. */
export const anyWorked = (w: OpponentUnknowns) => w.nature || w.item || w.points
/** The goal what's worked out is: your spread with anything of yours, else the opponent's build. */
export const goalOf = (w: { a: OpponentUnknowns; b: OpponentUnknowns }): Goal => (anyWorked(w.a) ? 'need' : 'build')

/** Where a side's builds come from: its usage data, its base forme's (a Mega with none of its own), or none. */
export type BuildSource = 'meta' | 'base' | 'none'
/** Where the items tried for a side come from: its usage data, the tournaments of a regulation with none yet
 * (`useSolverData`), or none to try, its item then as set. */
export type ItemSource = 'meta' | 'tournaments' | 'none'
