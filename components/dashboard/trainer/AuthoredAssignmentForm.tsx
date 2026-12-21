"use client";
import {useEffect,useState} from "react";
import {useRouter} from "next/navigation";
import {get,post} from "@/services/api";
const root="/v1/trainer/authored-assessments";
type Batch={id:string;name:string};
export default function AuthoredAssignmentForm(){
  const router=useRouter(),[batches,setBatches]=useState<Batch[]>([]),[loading,setLoading]=useState(true);
  const [batch,setBatch]=useState(""),[title,setTitle]=useState(""),[description,setDescription]=useState(""),[due,setDue]=useState("");
  const [questions,setQuestions]=useState(""),[notice,setNotice]=useState(""),[error,setError]=useState(""),[busy,setBusy]=useState(false);
  useEffect(()=>{get<Batch[]>(root+"/eligible-batches").then(setBatches).catch(()=>setError("Unable to verify eligible batches.")).finally(()=>setLoading(false));},[]);
  async function submit(){
    setBusy(true);setNotice("");setError("");
    try{
      await post(root,{batchId:batch,title,description,dueAt:new Date(due).toISOString(),questions:questions.split(/\r?\n/).map(s=>s.trim()).filter(Boolean)});
      setNotice("Assignment published to the authorized batch.");setTitle("");setDescription("");setQuestions("");router.refresh();
    }catch{setError("Assignment was not published. Verify batch eligibility, due date and questions.");}
    finally{setBusy(false);}
  }
  return <section className="space-y-3 rounded-xl border bg-white p-5">
    <h2 className="font-semibold">Publish a text assignment</h2>
    {error&&<p role="alert" className="text-red-700">{error}</p>}
    {notice&&<p role="status" className="text-green-700">{notice}</p>}
    {!loading&&batches.length===0&&<p className="text-sm">Assignment creation requires an active Admin-approved batch and current trainer eligibility.</p>}
    {batches.length>0&&<form className="grid gap-3" onSubmit={e=>{e.preventDefault();void submit();}}>
      <label>Active batch<select required value={batch} onChange={e=>setBatch(e.target.value)} className="block w-full rounded border p-2"><option value="">Select batch</option>{batches.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
      <label>Title<input required minLength={3} maxLength={150} value={title} onChange={e=>setTitle(e.target.value)} className="block w-full rounded border p-2"/></label>
      <label>Description<textarea maxLength={3000} value={description} onChange={e=>setDescription(e.target.value)} className="block w-full rounded border p-2"/></label>
      <label>Due date and time<input required type="datetime-local" value={due} onChange={e=>setDue(e.target.value)} className="block w-full rounded border p-2"/></label>
      <label>Questions (one per line)<textarea required rows={5} value={questions} onChange={e=>setQuestions(e.target.value)} className="block w-full rounded border p-2"/></label>
      <button type="submit" disabled={busy||!batch} className="rounded bg-primary px-4 py-2 text-white disabled:opacity-50">Publish assignment</button>
    </form>}
  </section>;
}
