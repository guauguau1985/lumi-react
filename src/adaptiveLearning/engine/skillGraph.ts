import { isMastered, type SkillEstimate } from './knowledgeTracing'

/** Grafo piloto de fracciones. Relaciones propuestas, no validadas aún.
 * Los OA de quinto siguen el contexto curricular del repositorio; los de sexto son referencias provisionales,
 * no a los identificadores históricos de las rutas de juegos.
 */
export const FRACTION_SKILLS = {
  'fraction.parts': { label: 'Reconocer partes iguales de un todo', oa: 'oa7', grade: 5, prerequisites: [] },
  'fraction.read': { label: 'Interpretar numerador y denominador', oa: 'oa7', grade: 5, prerequisites: ['fraction.parts'] },
  'fraction.equivalent': { label: 'Reconocer y construir fracciones equivalentes', oa: 'oa7', grade: 5, prerequisites: ['fraction.read'] },
  'fraction.add.same': { label: 'Sumar fracciones de igual denominador', oa: 'oa9', grade: 5, prerequisites: ['fraction.read'] },
  'fraction.subtract.same': { label: 'Restar fracciones de igual denominador', oa: 'oa9', grade: 5, prerequisites: ['fraction.read'] },
  'fraction.common': { label: 'Encontrar un denominador común y convertir fracciones', oa: 'oa9', grade: 5, prerequisites: ['fraction.equivalent'] },
  'fraction.add.different': { label: 'Sumar fracciones de distinto denominador', oa: 'oa9', grade: 5, prerequisites: ['fraction.common', 'fraction.add.same'] },
  'fraction.subtract.different': { label: 'Restar fracciones de distinto denominador', oa: 'oa9', grade: 5, prerequisites: ['fraction.common', 'fraction.subtract.same'] },
  'fraction.mixed.convert': { label: 'Convertir números mixtos y fracciones impropias', oa: 'oa5', grade: 6, prerequisites: ['fraction.read', 'fraction.equivalent'] },
  'fraction.mixed.add': { label: 'Sumar números mixtos', oa: 'oa6', grade: 6, prerequisites: ['fraction.mixed.convert', 'fraction.add.different'] },
  'fraction.mixed.subtract': { label: 'Restar números mixtos', oa: 'oa6', grade: 6, prerequisites: ['fraction.mixed.convert', 'fraction.subtract.different'] },
} as const

export type SkillId = keyof typeof FRACTION_SKILLS
export type SkillProfile = Partial<Record<SkillId, SkillEstimate>>
export type PrerequisiteStatus = 'unobserved' | 'needs-evidence' | 'needs-practice' | 'mastered'

export function prerequisiteStatus(estimate?: SkillEstimate): PrerequisiteStatus {
  if (!estimate || estimate.observations === 0) return 'unobserved'
  if (isMastered(estimate)) return 'mastered'
  if (estimate.observations < 5) return 'needs-evidence'
  return 'needs-practice'
}

/** Orden topológico: los prerrequisitos más básicos aparecen primero.
 * No propaga automáticamente los errores a otras habilidades.
 */
export function prerequisitesOf(target: SkillId): SkillId[] {
  const visited = new Set<SkillId>()
  const active = new Set<SkillId>()
  const ordered: SkillId[] = []
  function visit(id: SkillId): void {
    if (active.has(id)) throw new Error('Ciclo en el grafo de habilidades')
    if (visited.has(id)) return
    active.add(id)
    for (const prerequisite of FRACTION_SKILLS[id].prerequisites) visit(prerequisite)
    active.delete(id)
    visited.add(id)
    if (id !== target) ordered.push(id)
  }
  visit(target)
  return ordered
}

/** Sugiere evaluar o reforzar; no afirma que un prerrequisito sea
 * la causa de un error. La falta de datos nunca equivale a falta de dominio.
 */
export function prerequisiteCandidates(target: SkillId, profile: SkillProfile) {
  return prerequisitesOf(target)
    .map(skill => ({ skill, status: prerequisiteStatus(profile[skill]) }))
    .filter(candidate => candidate.status !== 'mastered')
}
