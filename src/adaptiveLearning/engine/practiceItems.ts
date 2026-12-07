import type { SkillId } from './skillGraph'
import { diagnoseFraction, type FractionTask } from './errorDiagnosis'
export interface PracticeItem {
  key: string
  skill: SkillId
  prompt: string
  options: string[]
  answer: string
  hint: string
  operation?: FractionTask
}
const rand = (min: number, max: number) => min + Math.floor(Math.random() * (max - min + 1))
function gcd(a: number, b: number): number { return b === 0 ? Math.abs(a) : gcd(b, a % b) }
function fraction(n: number, d: number): string {
  const g = gcd(n, d)
  return d / g === 1 ? String(n / g) : `${n / g}/${d / g}`
}
function mixed(n: number, d: number): string {
  const whole = Math.floor(n / d)
  const rest = n % d
  return rest === 0 ? String(whole) : whole === 0 ? fraction(rest, d) : `${whole} ${fraction(rest, d)}`
}
function choices(answer: string, candidates: string[], fallback: (i: number) => string): string[] {
  const result = [...new Set([answer, ...candidates])].slice(0, 5)
  for (let i = 1; result.length < 5; i++) {
    const option = fallback(i)
    if (!result.includes(option)) result.push(option)
  }
  for (let i = result.length - 1; i > 0; i--) {
    const j = rand(0, i)
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}
export function makePracticeItem(skill: SkillId): PracticeItem {
  const d = rand(3, 12), n = rand(1, d - 1), k = rand(2, 5), w = rand(1, 5)
  let prompt: string, answer: string, distractors: string[], hint: string
  let operation: FractionTask | undefined
  if (skill === 'fraction.parts') {
    prompt = `Una barra se divide en ${d} partes iguales. Pintas ${n}. ¿Cuántas partes quedan sin pintar?`
    answer = String(d - n); distractors = [String(n), String(d), String(d+n), String(d-n+1)]
    hint = 'Dibuja todas las partes y cuenta las que no pintaste.'
  } else if (skill === 'fraction.read') {
    const numerator = Math.random() < .5
    prompt = `En la fracción ${n}/${d}, ¿cuál es el ${numerator ? 'numerador' : 'denominador'}?`
    answer = String(numerator ? n : d); distractors = [String(numerator ? d : n), String(d+n), String(d+1), String(n-1)]
    hint = 'El numerador indica las partes consideradas; el denominador, las partes iguales del entero.'
  } else if (skill === 'fraction.equivalent' || skill === 'fraction.common') {
    const common = skill === 'fraction.common'
    if (common) {
      const second = d === 12 ? 11 : d+1
      const commonDen = d*second/gcd(d,second)
      prompt = `¿Cuál es el menor denominador común para 1/${d} y 1/${second}?`
      answer = String(commonDen); distractors = [String(d),String(second),String(d+second),String(commonDen+1)]
      hint = 'Busca el menor número que sea múltiplo de ambos denominadores.'
    } else {
      prompt = `¿Qué numerador falta para que ${n}/${d} = ?/${d*k}?`
      answer = String(n*k); distractors = [String(n), String(n+k), String(d*k), String(n*k+1)]
      hint = 'Multiplica el numerador y el denominador por el mismo número.'
    }
  } else if (skill === 'fraction.mixed.convert') {
    const reverse = Math.random() < .5
    prompt = reverse ? `Expresa ${w*d+n}/${d} como número mixto simplificado.` :
      `Expresa ${w} ${n}/${d} como fracción impropia simplificada.`
    answer = reverse ? mixed(w*d+n,d) : fraction(w*d+n,d)
    distractors = [n, (w+1)*d+n, (w-1)*d+n, w+n].map(x => reverse ? mixed(x,d) : fraction(x,d))
    hint = 'Cada entero contiene tantas partes como indica el denominador.'
  } else {
    const isMixed = skill.startsWith('fraction.mixed.')
    const same = skill.endsWith('.same')
    const op = skill.includes('subtract') ? '-' : '+'
    const d2 = same ? d : d === 12 ? 11 : d+1
    let a = { n: isMixed ? w*d+n : n, d }
    let b = { n: (isMixed ? rand(1,3)*d2 : 0)+rand(1,d2-1), d: d2 }
    if (op === '-' && a.n*b.d < b.n*a.d) [a,b] = [b,a]
    operation = { a,b,op }
    const denom = a.d*b.d, sign = op === '+' ? 1 : -1
    const num = a.n*b.d+sign*b.n*a.d
    const format = isMixed ? mixed : fraction
    prompt = `${isMixed ? mixed(a.n,a.d) : `${a.n}/${a.d}`} ${op} ${isMixed ? mixed(b.n,b.d) : `${b.n}/${b.d}`} = ?`
    answer = format(num,denom)
    distractors = [format(a.n+sign*b.n, a.d+b.d), format(a.n+sign*b.n,denom), format(num+1,denom), format(num+denom,denom)]
    hint = a.d === b.d ? 'Opera los numeradores y conserva el denominador.' : 'Busca un denominador común y convierte las fracciones antes de operar.'
  }
  return { key: skill + ':' + prompt, skill, prompt, answer,
    options: choices(answer,distractors,i => answer.includes('/') || skill.includes('mixed') ? fraction(100+i,1) : String(100+i)),
    hint, operation }
}
export function feedbackFor(item: PracticeItem, selected: string): string {
  if (selected === item.answer) return '¡Bien! Respuesta correcta.'
  if (item.operation && !item.skill.includes('mixed')) {
    const [n,d = '1'] = selected.split('/')
    const result = diagnoseFraction(item.operation, { n: Number(n), d: Number(d) })
    if (result.status === 'incorrect') return result.hypotheses[0]?.hint ?? item.hint
  }
  return item.hint
}
