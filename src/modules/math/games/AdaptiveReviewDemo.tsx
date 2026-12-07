import { useState } from 'react'
import { initialAdaptiveState, recordObservation, completeReview, learningPlan, decide } from '@/adaptiveLearning/engine/adaptiveEngine'
import { encodeSnapshot, decodeSnapshot } from '@/adaptiveLearning/engine/adaptiveSnapshot'
import type { SkillId } from '@/adaptiveLearning/engine/skillGraph'

const DAY = 86400000
const SKILL: SkillId = 'fraction.mixed.convert'
function start() {
  const now = Date.now()
  let state = initialAdaptiveState()
  for (let i=0;i<6;i++) state = recordObservation(state,SKILL,true,true)
  state = completeReview(state,SKILL,'independent-correct',now)
  return {now,state,day:0}
}
/** Uses only generated evidence, separate from the actual student's session.
 * Simulates elapsed time and serialization without storing personal data.
 */
export default function AdaptiveReviewDemo() {
  const [demo,setDemo] = useState(start)
  const [restored,setRestored] = useState(false)
  const review = learningPlan(demo.state,demo.now)[0]
  const estimate = demo.state.profile[SKILL]
  const days = Math.max(0,Math.ceil((review.dueAt-demo.now)/DAY))
  function advanceDay() {
    setDemo(d=>({...d,now:d.now+DAY,day:d.day+1}))
  }
  function restore() {
    const state = decodeSnapshot(JSON.parse(JSON.stringify(encodeSnapshot(demo.state))))
    if (state) {setDemo(d=>({...d,state}));setRestored(true)}
  }
  function finish(correct: boolean) {
    setDemo(d=>{
      let state=d.state
      for(let i=0;i<3;i++) state=recordObservation(state,SKILL,correct,true)
      return {...d,state:completeReview(state,SKILL,correct?'independent-correct':'incorrect',d.now)}
    })
  }
  return <details className="rounded-2xl border bg-[var(--color-card)] p-5 space-y-3">
    <summary className="font-bold cursor-pointer">Demostración técnica · calendario adaptativo</summary>
    <p className="text-sm">Perfil ficticio independiente. Simula varios días sin guardar datos reales.</p>
    <p>Día simulado: {demo.day+1} · Dominio estimado: {Math.round((estimate?.mastery??0)*100)}%</p>
    <p role="status" className="font-semibold">{days===0?'Repaso recomendado hoy':`Próximo repaso en ${days} días`}</p>
    <p className="text-sm">Decisión del motor: {decide(demo.state,SKILL,demo.now).reason}</p>
    <div className="flex flex-wrap gap-2">
      <button type="button" className="rounded-lg border px-3 py-2" onClick={advanceDay}>Simular un día más</button>
      <button type="button" className="rounded-lg border px-3 py-2" onClick={restore}>Simular guardar y recuperar</button>
      <button type="button" className="rounded-lg border px-3 py-2" onClick={()=>{setDemo(start());setRestored(false)}}>Reiniciar demostración</button>
    </div>
    {restored && <p role="status" className="text-sm">Estado serializado y recuperado en memoria correctamente.</p>}
    {days===0 && <div className="flex flex-wrap gap-2">
      <button type="button" className="rounded-lg border px-3 py-2" onClick={()=>finish(true)}>Simular repaso correcto sin ayuda</button>
      <button type="button" className="rounded-lg border px-3 py-2" onClick={()=>finish(false)}>Simular repaso incorrecto</button>
    </div>}
  </details>
}
