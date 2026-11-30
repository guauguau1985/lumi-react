import { initialEstimate, observe, isMastered } from './knowledgeTracing'
import { FRACTION_SKILLS, prerequisiteCandidates, type SkillId, type SkillProfile } from './skillGraph'
import { diagnoseFraction, type FractionTask, type Fraction, type Diagnosis } from './errorDiagnosis'
import { scheduleReview, recommendReviews, type ReviewState, type ReviewOutcome } from './spacedReview'

export interface AdaptiveState {
  profile: SkillProfile
  reviews: Partial<Record<SkillId, ReviewState>>
  streaks: Partial<Record<SkillId, number>>
}
export function initialAdaptiveState(): AdaptiveState {
  return { profile: {}, reviews: {}, streaks: {} }
}
export type Decision = {
  action: 'assess' | 'practice' | 'reinforce' | 'advance' | 'review'
  skill: SkillId
  reason: string
}
export function decide(state: AdaptiveState, target: SkillId, now: number): Decision {
  const estimate = state.profile[target]
  const due = state.reviews[target]
  if (due && due.dueAt <= now)
    return { action: 'review', skill: target, reason: 'Repaso programado pendiente' }
  if (estimate && isMastered(estimate))
    return { action: 'advance', skill: target, reason: 'Dominio estimado suficiente' }
  if ((state.streaks[target] ?? 0) >= 2) {
    const candidate = prerequisiteCandidates(target, state.profile)[0]
    if (candidate) return {
      action: candidate.status === 'needs-practice' ? 'reinforce' : 'assess',
      skill: candidate.skill, reason: 'Comprobar conocimiento previo tras errores repetidos',
    }
    return { action: 'reinforce', skill: target, reason: 'Practicar con otra representación' }
  }
  return { action: !estimate || estimate.observations < 5 ? 'assess' : 'practice',
    skill: target, reason: 'Recopilar evidencia independiente de la habilidad' }
}
/** Call once per unique first attempt. Integration must deduplicate item IDs.
 * Assisted answers and retries never update mastery or independent error streaks.
 */
export function recordObservation(state: AdaptiveState, skill: SkillId,
  correct: boolean, independentFirstAttempt: boolean): AdaptiveState {
  if (!independentFirstAttempt) return state
  return { ...state,
    profile: { ...state.profile, [skill]: observe(state.profile[skill] ?? initialEstimate(), correct) },
    streaks: { ...state.streaks, [skill]: correct ? 0 : (state.streaks[skill] ?? 0) + 1 },
  }
}
export function recordFractionAnswer(state: AdaptiveState, task: FractionTask,
  answer: Fraction, independentFirstAttempt: boolean, now: number):
  { state: AdaptiveState; diagnosis: Diagnosis; decision: Decision } {
  const skill: SkillId = task.op === '+'
    ? task.a.d === task.b.d ? 'fraction.add.same' : 'fraction.add.different'
    : task.a.d === task.b.d ? 'fraction.subtract.same' : 'fraction.subtract.different'
  const diagnosis = diagnoseFraction(task, answer)
  const next = diagnosis.status === 'invalid' ? state :
    recordObservation(state, skill, diagnosis.status === 'correct', independentFirstAttempt)
  return { state: next, diagnosis, decision: decide(next, skill, now) }
}
/** Call once per completed review, using session-level outcome.
 * Do not call for invalid submissions or abandoned sessions.
 */
export function completeReview(state: AdaptiveState, skill: SkillId,
  outcome: ReviewOutcome, now: number): AdaptiveState {
  const estimate = state.profile[skill]
  if (!estimate) return state
  return { ...state, reviews: { ...state.reviews,
    [skill]: scheduleReview(skill, estimate, outcome, now, state.reviews[skill]) } }
}
export function learningPlan(state: AdaptiveState, now: number, limit = 3) {
  const reviews = Object.values(state.reviews).filter((r): r is ReviewState => r !== undefined)
  return recommendReviews(reviews, now, limit).map(r => ({
    ...r, label: FRACTION_SKILLS[r.skill].label,
  }))
}
