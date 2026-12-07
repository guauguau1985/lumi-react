import { useRef, useState } from 'react'
import AdaptiveReviewDemo from './AdaptiveReviewDemo'
import { completeReview, decide, initialAdaptiveState, learningPlan, recordObservation, type Decision } from '@/adaptiveLearning/engine/adaptiveEngine'
import { isMastered } from '@/adaptiveLearning/engine/knowledgeTracing'
import { FRACTION_SKILLS, type SkillId } from '@/adaptiveLearning/engine/skillGraph'
import { makePracticeItem, feedbackFor, type PracticeItem } from '@/adaptiveLearning/engine/practiceItems'

const TARGETS: SkillId[] = ['fraction.mixed.convert','fraction.mixed.add','fraction.mixed.subtract']
const DAY = 86400000

/** Experimental session only: no accounts, storage or remote writes. */
export default function AdaptiveFractionPractice() {
  const [state,setState] = useState(initialAdaptiveState)
  const [target,setTarget] = useState<SkillId>(TARGETS[0])
  const [item,setItem] = useState<PracticeItem>(() => makePracticeItem(TARGETS[0]))
  const [feedback,setFeedback] = useState('')
  const [selected,setSelected] = useState<string | null>(null)
  const [nextSkill,setNextSkill] = useState<SkillId | null>(null)
  const [message,setMessage] = useState('')
  const [helped,setHelped] = useState(false)
  const locked = useRef(false)
  const seen = useRef(new Set<string>())
  const reviewAttempts = useRef<Partial<Record<SkillId,{count:number; correct:number; assisted:boolean}>>>({})

  function newItem(skill: SkillId) {
    let candidate = makePracticeItem(skill)
    for (let i=0; i<80 && seen.current.has(candidate.key); i++) candidate = makePracticeItem(skill)
    if (seen.current.has(candidate.key)) {
      setMessage('Ya practicaste varios ejercicios de esta habilidad. Elige otro desafío.')
      return
    }
    locked.current = false
    setItem(candidate); setSelected(null); setFeedback(''); setHelped(false); setNextSkill(null); setMessage('')
  }
  function explainDecision(d: Decision): string {
    if (d.action === 'advance') return '¡Buen trabajo! Podemos continuar con otro desafío.'
    if (d.action === 'review') return 'Hagamos un repaso breve para comprobar cuánto recuerdas.'
    if (d.skill !== item.skill) return 'Practiquemos primero un conocimiento que te ayudará con este desafío.'
    if (d.action === 'reinforce') return 'Probemos otra pregunta para reforzar lo aprendido.'
    return 'Continuemos practicando.'
  }
  function answer(value: string) {
    if (locked.current || selected !== null || seen.current.has(item.key)) return
    locked.current = true
    seen.current.add(item.key)
    const now = Date.now(), correct = value === item.answer
    let next = recordObservation(state,item.skill,correct,!helped)
    const oldReview = state.reviews[item.skill]
    const estimate = next.profile[item.skill]
    if (estimate && !oldReview && isMastered(estimate) && correct && !helped) {
      next = completeReview(next,item.skill,'independent-correct',now)
    } else if (oldReview && oldReview.dueAt <= now) {
      const progress = reviewAttempts.current[item.skill] ?? {count:0,correct:0,assisted:false}
      const updated = {count:progress.count+1,correct:progress.correct+Number(correct),assisted:progress.assisted||helped}
      reviewAttempts.current[item.skill] = updated
      if (updated.count >= 3) {
        next = completeReview(next,item.skill,updated.correct < 3 ? 'incorrect' : updated.assisted ? 'assisted' : 'independent-correct',now)
        delete reviewAttempts.current[item.skill]
      }
    }
    const decision = decide(next,item.skill,now)
    const recommended = decision.action === 'advance'
      ? item.skill !== target ? target : TARGETS[(TARGETS.indexOf(target)+1)%TARGETS.length]
      : decision.skill
    setState(next); setSelected(value); setFeedback(feedbackFor(item,value)); setNextSkill(recommended); setMessage(explainDecision(decision))
  }
  const plan = learningPlan(state,Date.now())
  return <section className="max-w-3xl mx-auto space-y-4">
    <div className="rounded-2xl border bg-[var(--color-card)] p-5 space-y-3">
      <h2 className="text-xl font-bold">Aventura de fracciones · 6° básico</h2>
      <p className="text-sm">Elige un desafío. Si necesitas reforzar algo de quinto, Lumi te ayudará.</p>
      <div className="flex flex-wrap gap-2">
        {TARGETS.map(skill => <button key={skill} type="button" className="rounded-xl border px-3 py-2 text-sm" aria-pressed={target===skill}
          onClick={()=>{setTarget(skill);newItem(skill)}}>{FRACTION_SKILLS[skill].label}</button>)}
      </div>
    </div>
    <div className="rounded-2xl border bg-[var(--color-card)] p-5 space-y-4">
      <p className="text-sm">Práctica de {FRACTION_SKILLS[item.skill].grade}° · {FRACTION_SKILLS[item.skill].label}</p>
      <h3 className="text-xl font-bold">{item.prompt}</h3>
      <div className="grid grid-cols-2 gap-2">
        {item.options.map(option=><button type="button" key={option} disabled={selected!==null}
          className="rounded-xl border p-3 text-lg disabled:opacity-70"
          onClick={()=>answer(option)}>{option}{selected!==null && option===item.answer?' ✓':''}</button>)}
      </div>
      {selected===null && <button type="button" className="underline text-sm" onClick={()=>setHelped(true)}>Necesito una pista</button>}
      {helped && <p className="text-sm">{item.hint}</p>}
      {feedback && <p role="status" className="font-medium">{feedback}</p>}
      {message && <p role="status">{message}</p>}
      {selected!==null && nextSkill && <button type="button" className="rounded-xl bg-emerald-700 text-white px-4 py-2"
        onClick={()=>{if(TARGETS.includes(nextSkill))setTarget(nextSkill);newItem(nextSkill)}}>Continuar</button>}
    </div>
    <div className="rounded-2xl border bg-[var(--color-card)] p-5 space-y-2">
      <h3 className="font-bold">Mi plan de aprendizaje</h3>
      {plan.length===0 ? <p className="text-sm">Lumi sugerirá repasos a medida que practiques.</p> :
        plan.map(review=><div key={review.skill} className="flex flex-wrap items-center justify-between gap-2">
          <span>{review.label}</span><span className="text-sm">{review.reason==='review-due'?'Repasar hoy':`En ${Math.max(1,Math.ceil((review.dueAt-Date.now())/DAY))} días`}</span>
          {review.reason==='review-due' && <button type="button" className="underline" onClick={()=>newItem(review.skill)}>Repasar</button>}
        </div>)}
      <p className="text-xs opacity-75">Versión experimental: el avance de esta sesión no se guarda al salir.</p>
    </div>
    <AdaptiveReviewDemo />
  </section>
}
