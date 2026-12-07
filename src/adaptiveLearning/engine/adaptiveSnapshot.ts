import { initialAdaptiveState, type AdaptiveState } from './adaptiveEngine'
import { FRACTION_SKILLS, type SkillId } from './skillGraph'

export const SNAPSHOT_VERSION = 1
const DAY = 86400000
export interface AdaptiveSnapshot {
  version: 1
  state: AdaptiveState
}
function object(value: unknown): value is Record<string,unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
function integer(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max
}
function knownSkill(key: string): key is SkillId {
  return Object.prototype.hasOwnProperty.call(FRACTION_SKILLS,key)
}
/** Validate untrusted persisted snapshots before restoring.
 * No names, emails, device identifiers, free text or raw answers are stored.
 * Return null for unsupported or malformed data; never silently reset it.
 */
export function decodeSnapshot(value: unknown): AdaptiveState | null {
  if (!object(value) || value.version !== SNAPSHOT_VERSION || !object(value.state)) return null
  const {profile,reviews,streaks} = value.state
  if (!object(profile) || !object(reviews) || !object(streaks)) return null
  const result = initialAdaptiveState()
  for (const [key, estimate] of Object.entries(profile)) {
    if (!knownSkill(key) || !object(estimate) ||
      typeof estimate.mastery !== 'number' || !Number.isFinite(estimate.mastery) ||
      estimate.mastery < 0 || estimate.mastery > 1 ||
      !integer(estimate.observations,1,1000000)) return null
    result.profile[key] = {mastery:estimate.mastery,observations:estimate.observations}
  }
  for (const [key, streak] of Object.entries(streaks)) {
    const estimate = knownSkill(key) ? result.profile[key] : undefined
    if (!knownSkill(key) || !estimate || !integer(streak,0,estimate.observations)) return null
    result.streaks[key] = streak
  }
  for (const [key, review] of Object.entries(reviews)) {
    if (!knownSkill(key) || !result.profile[key] || !object(review) || review.skill !== key ||
      !integer(review.reviewedAt,0,8640000000000000-30*DAY) ||
      !integer(review.intervalDays,1,30) ||
      !integer(review.dueAt,0,8640000000000000) ||
      review.dueAt !== review.reviewedAt + review.intervalDays*DAY ||
      !integer(review.independentSuccesses,0,1000000)) return null
    result.reviews[key] = {skill:key,reviewedAt:review.reviewedAt,dueAt:review.dueAt,
      intervalDays:review.intervalDays,independentSuccesses:review.independentSuccesses}
  }
  return result
}
export function encodeSnapshot(state: AdaptiveState): AdaptiveSnapshot {
  const validated = decodeSnapshot({version:SNAPSHOT_VERSION,state})
  if (!validated) throw new Error('Estado adaptativo inválido')
  return {version:SNAPSHOT_VERSION,state:validated}
}
