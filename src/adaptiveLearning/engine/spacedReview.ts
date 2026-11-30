import { isMastered, type SkillEstimate } from './knowledgeTracing'
import type { SkillId } from './skillGraph'

const DAY = 86400000
const MAX_DAYS = 30
export type ReviewOutcome = 'independent-correct' | 'assisted' | 'incorrect'
export interface ReviewState {
  skill: SkillId
  reviewedAt: number
  dueAt: number
  intervalDays: number
  independentSuccesses: number
}
export interface ReviewRecommendation {
  skill: SkillId
  dueAt: number
  reason: 'review-due' | 'upcoming'
}
/** Experimental scheduling heuristic, not a calibrated forgetting model.
 * Call once per completed review session, not for every answer.
 * Only independent retrieval after the scheduled interval expands it.
 */
export function scheduleReview(skill: SkillId, estimate: SkillEstimate,
  outcome: ReviewOutcome, now: number, previous?: ReviewState): ReviewState {
  if (!Number.isFinite(now) || now < 0 || (previous &&
    (previous.skill !== skill || now <= previous.reviewedAt ||
      !Number.isFinite(previous.intervalDays) || previous.intervalDays < 1 ||
      previous.intervalDays > MAX_DAYS || !Number.isFinite(previous.dueAt) ||
      !Number.isSafeInteger(previous.independentSuccesses) ||
      previous.independentSuccesses < 0))) throw new RangeError('Repaso inválido')
  let intervalDays = 1
  let independentSuccesses = 0
  if (outcome === 'independent-correct' && isMastered(estimate)) {
    if (!previous) {
      intervalDays = 2
      independentSuccesses = 1
    } else if (now >= previous.dueAt) {
      intervalDays = Math.min(MAX_DAYS, Math.max(2, Math.ceil(previous.intervalDays * 1.7)))
      independentSuccesses = previous.independentSuccesses + 1
    } else {
      // Early practice does not postpone an already scheduled review.
      return previous
    }
  } else if (outcome === 'assisted') {
    intervalDays = Math.max(1, Math.floor((previous?.intervalDays ?? 2) / 2))
  }
  return { skill, reviewedAt: now, dueAt: now + intervalDays * DAY,
    intervalDays, independentSuccesses }
}
/** Sorted queue; no notification delivery or personal data access. */
export function recommendReviews(states: readonly ReviewState[], now: number,
  limit = 3): ReviewRecommendation[] {
  if (!Number.isFinite(now) || !Number.isSafeInteger(limit) || limit < 0)
    throw new RangeError('Consulta de repaso inválida')
  return [...states].sort((a, b) => a.dueAt - b.dueAt)
    .slice(0, limit).map(state => ({ skill: state.skill, dueAt: state.dueAt,
      reason: state.dueAt <= now ? 'review-due' : 'upcoming' }))
}
