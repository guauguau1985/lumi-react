import type { SkillId } from './skillGraph'

export type Fraction = { n: number; d: number }
export type FractionTask = { a: Fraction; b: Fraction; op: '+' | '-' }
export type ErrorCode = 'invalid-input' | 'add-denominators' | 'subtract-denominators' | 'ignore-denominator-conversion' | 'wrong-operation' | 'unknown'
export type ErrorHypothesis = { code: ErrorCode; skill?: SkillId; hint: string }
export type Diagnosis = { status: 'correct' | 'invalid' | 'incorrect'; hypotheses: ErrorHypothesis[] }

function valid(f: Fraction): boolean {
  return Number.isSafeInteger(f.n) && Number.isSafeInteger(f.d) &&
    Math.abs(f.n) <= 1000000 && f.d > 0 && f.d <= 1000000
}
function equal(a: Fraction, b: Fraction): boolean {
  return a.d > 0 && b.d > 0 && a.n * b.d === b.n * a.d
}
/** Hipótesis a partir de la respuesta, nunca diagnóstico definitivo.
 * Una respuesta equivalente es correcta aunque no esté simplificada.
 * Las respuestas inválidas no deben alimentar BKT.
 */
export function diagnoseFraction(task: FractionTask, answer: Fraction): Diagnosis {
  const { a, b, op } = task
  if (!valid(a) || !valid(b)) throw new RangeError('Ejercicio inválido')
  if (!valid(answer)) return { status: 'invalid', hypotheses: [
    { code: 'invalid-input', hint: 'Escribe números enteros y un denominador mayor que cero.' },
  ] }
  const sign = op === '+' ? 1 : -1
  const expected = { n: a.n * b.d + sign * b.n * a.d, d: a.d * b.d }
  if (equal(answer, expected)) return { status: 'correct', hypotheses: [] }
  const hypotheses: ErrorHypothesis[] = []
  const raw = a.n + sign * b.n
  if (op === '+' && equal(answer, { n: raw, d: a.d + b.d })) {
    hypotheses.push({ code: 'add-denominators', skill: 'fraction.read',
      hint: '¿Qué representa el denominador? Prueba con partes iguales de una pizza.' })
  }
  if (op === '-' && equal(answer, { n: raw, d: a.d - b.d })) {
    hypotheses.push({ code: 'subtract-denominators', skill: 'fraction.read',
      hint: 'Al quitar partes, revisa si cambia el tamaño de cada parte.' })
  }
  if (a.d !== b.d && (equal(answer, { n: raw, d: a.d }) ||
      equal(answer, { n: raw, d: b.d }) || equal(answer, { n: raw, d: a.d * b.d }))) {
    hypotheses.push({ code: 'ignore-denominator-conversion', skill: 'fraction.common',
      hint: 'Representa ambas fracciones con partes del mismo tamaño antes de operar.' })
  }
  if (equal(answer, { n: a.n * b.d - sign * b.n * a.d, d: a.d * b.d })) {
    hypotheses.push({ code: 'wrong-operation', hint: 'Revisa si el ejercicio pide juntar o quitar cantidades.' })
  }
  if (!hypotheses.length) hypotheses.push({ code: 'unknown', hint: 'Veamos un ejemplo paso a paso y probemos otro ejercicio.' })
  return { status: 'incorrect', hypotheses }
}
