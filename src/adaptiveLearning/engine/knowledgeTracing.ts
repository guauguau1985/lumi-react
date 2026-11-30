/** Seguimiento bayesiano clásico (BKT), por habilidad.
 * Parámetros iniciales ilustrativos, pendientes de calibración pedagógica.
 * Solo admite observaciones independientes, sin ayuda, de primer intento.
 */
export interface BktParameters {
  initial: number
  learn: number
  guess: number
  slip: number
}
export interface SkillEstimate {
  mastery: number
  observations: number
}
export const DEFAULT_BKT: Readonly<BktParameters> = {
  initial: 0.25, learn: 0.12, guess: 0.2, slip: 0.1,
}
function probability(value: number): number {
  if (!Number.isFinite(value) || value < 0 || value > 1) {
    throw new RangeError('Probabilidad fuera de rango')
  }
  return value
}
function validate(params: BktParameters): void {
  probability(params.initial)
  probability(params.learn)
  probability(params.guess)
  probability(params.slip)
  if (params.guess <= 0 || params.slip <= 0 || params.guess + params.slip >= 1) {
    throw new RangeError('Parámetros de observación no identificables')
  }
}
export function initialEstimate(params: BktParameters = DEFAULT_BKT): SkillEstimate {
  validate(params)
  return { mastery: params.initial, observations: 0 }
}
export function observe(
  state: SkillEstimate,
  correct: boolean,
  params: BktParameters = DEFAULT_BKT,
): SkillEstimate {
  validate(params)
  const prior = probability(state.mastery)
  if (!Number.isSafeInteger(state.observations) || state.observations < 0 ||
      state.observations >= Number.MAX_SAFE_INTEGER) {
    throw new RangeError('Cantidad de observaciones inválida')
  }
  const known = correct ? 1 - params.slip : params.slip
  const unknown = correct ? params.guess : 1 - params.guess
  const posterior = prior * known / (prior * known + (1 - prior) * unknown)
  return {
    mastery: Math.min(1, posterior + (1 - posterior) * params.learn),
    observations: state.observations + 1,
  }
}
export function isMastered(state: SkillEstimate): boolean {
  // Umbral provisional; no equivale a una evaluación pedagógica validada.
  return state.observations >= 5 && state.mastery >= 0.9
}
