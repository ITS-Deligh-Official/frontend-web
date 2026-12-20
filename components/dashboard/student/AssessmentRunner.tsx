"use client";
import {useState} from "react";
import {useRouter} from "next/navigation";
import {studentAssessmentService} from "@/services/student/assessment.service";
import type {AssessmentDetail} from "@/types/student";
export default function AssessmentRunner({assessment}:{assessment:AssessmentDetail}){
  const router=useRouter(),[attempt,setAttempt]=useState(""),[busy,setBusy]=useState(false);
  const [answers,setAnswers]=useState<Record<number,string>>({}),[error,setError]=useState(""),[done,setDone]=useState(false);
  const questions=assessment.questions??[];
  if(done)return <p role="status" className="rounded border p-4 text-green-700">Assignment submitted successfully.</p>;
  if(!assessment.canAttempt||!questions.length)return <p className="rounded border p-4 text-sm">No open authored assessment is available to submit.</p>;
  async function start(){
    setBusy(true);setError("");
    try{const r=await studentAssessmentService.start(assessment.id);setAttempt(r.attemptId);}
    catch{setError("Unable to start. Check enrollment and assessment deadline.");}
    finally{setBusy(false);}
  }
  async function submit(){
    setBusy(true);setError("");
    try{await studentAssessmentService.submitAnswers(assessment.id,attempt,answers);setDone(true);router.refresh();}
    catch{setError("Submission was not accepted. Check your deadline and try again.");}
    finally{setBusy(false);}
  }
  return <section className="rounded-xl border p-4">
    {error&&<p role="alert" className="text-red-700">{error}</p>}
    {!attempt?<button disabled={busy} className="rounded bg-primary p-3 text-white disabled:opacity-50" onClick={()=>void start()}>Start assignment</button>:<form className="space-y-4" onSubmit={e=>{e.preventDefault();void submit();}}>
      {questions.map(q=><label key={q.number} className="block text-sm">{q.number}. {q.prompt}
        <textarea required maxLength={10000} value={answers[q.number-1]||""} onChange={e=>setAnswers(prev=>({...prev,[q.number-1]:e.target.value}))} className="mt-1 w-full rounded border p-2" rows={3}/>
      </label>)}
      <button type="submit" disabled={busy||questions.some(q=>!answers[q.number-1]?.trim())} className="rounded bg-primary p-3 text-white disabled:opacity-50">Submit assignment</button>
    </form>}
  </section>;
}
