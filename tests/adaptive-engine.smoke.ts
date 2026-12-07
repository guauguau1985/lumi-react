import { encodeSnapshot, decodeSnapshot } from '../src/adaptiveLearning/engine/adaptiveSnapshot'
import { initialEstimate, observe, isMastered } from '../src/adaptiveLearning/engine/knowledgeTracing'
import { prerequisitesOf, FRACTION_SKILLS, type SkillId } from '../src/adaptiveLearning/engine/skillGraph'
import { diagnoseFraction } from '../src/adaptiveLearning/engine/errorDiagnosis'
import { initialAdaptiveState, recordObservation, decide, completeReview, learningPlan } from '../src/adaptiveLearning/engine/adaptiveEngine'
import { makePracticeItem } from '../src/adaptiveLearning/engine/practiceItems'
function assert(ok: boolean, msg: string): void { if (!ok) throw new Error(msg) }
const initial = initialEstimate()
assert(observe(initial,true).mastery > initial.mastery,'Acierto debe aumentar dominio inicial')
assert(observe(initial,false).mastery < initial.mastery,'Error debe reducir dominio inicial')
const skill = 'fraction.mixed.add'
assert(prerequisitesOf(skill).includes('fraction.common'),'Dependencia entre cursos')
const task = {a:{n:1,d:2},b:{n:1,d:3},op:'+' as const}
assert(diagnoseFraction(task,{n:10,d:12}).status==='correct','Aceptar equivalencia')
assert(diagnoseFraction(task,{n:2,d:5}).hypotheses.some(h=>h.code==='add-denominators'),'Detectar suma de denominadores')
assert(diagnoseFraction(task,{n:1,d:0}).status==='invalid','Rechazar denominador cero')
let state = initialAdaptiveState()
assert(recordObservation(state,skill,true,false)===state,'No contar ayuda')
state = recordObservation(recordObservation(state,skill,false,true),skill,false,true)
assert(decide(state,skill,0).skill!==skill,'Evaluar conocimiento previo')
state = initialAdaptiveState()
for(let i=0;i<5;i++)state=recordObservation(state,skill,true,true)
assert(isMastered(state.profile[skill]!),'Dominio tras evidencia acumulada')
state=completeReview(state,skill,'independent-correct',1000)
const review=state.reviews[skill]!
assert(learningPlan(state,review.dueAt)[0].reason==='review-due','Avisar repaso vencido')
state=completeReview(state,skill,'independent-correct',review.dueAt)
assert(state.reviews[skill]!.intervalDays>review.intervalDays,'Ampliar intervalo tras recuperación')
for(const id of Object.keys(FRACTION_SKILLS) as SkillId[]) {
  prerequisitesOf(id)
  for(let i=0;i<100;i++){
    const item=makePracticeItem(id)
    assert(item.options.length===5 && new Set(item.options).size===5,'Cinco opciones distintas')
    assert(item.options.includes(item.answer),'Alternativa correcta presente')
    assert(!item.options.some(x=>/NaN|Infinity/.test(x)),'Alternativas numéricas válidas')
  }
}
const snapshot=encodeSnapshot(state)
assert(JSON.stringify(decodeSnapshot(JSON.parse(JSON.stringify(snapshot))))===JSON.stringify(snapshot.state),'Restaurar dominio y calendario')
assert(decodeSnapshot({version:2,state})===null,'Rechazar versión desconocida')
assert(decodeSnapshot({version:1,state:{...state,profile:{[skill]:{mastery:1.5,observations:5}}}})===null,'Rechazar dominio inválido')
assert(decodeSnapshot({version:1,state:{...state,reviews:{[skill]:{...state.reviews[skill],dueAt:0}}}})===null,'Rechazar fechas inconsistentes')
console.log('Pruebas básicas del motor adaptativo: OK')
