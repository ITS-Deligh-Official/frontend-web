"use client";
import {useEffect,useState} from "react";
import {useRouter} from "next/navigation";
import {get} from "@/services/api";
import {trainerService} from "@/services/trainer/trainer.service";
type Scope={subjectCode:string;level:number};
export default function TrainerCourseProposal(){
 const router=useRouter(),[scopes,setScopes]=useState<Scope[]>([]),[selected,setSelected]=useState(""),[title,setTitle]=useState(""),[description,setDescription]=useState("");
 const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
 useEffect(()=>{get<Scope[]>("/v1/trainer/governance/eligibilities").then(setScopes).catch(()=>setError("Unable to verify teaching eligibility.")).finally(()=>setLoading(false));},[]);
 async function submit(){
  const scope=scopes[Number(selected)];if(selected===""||!scope)return;
  setBusy(true);setError("");setNotice("");
  try {await trainerService.createCourse({title,description,subjectCode:scope.subjectCode,teachingLevel:scope.level});setTitle("");setDescription("");setNotice("Course proposal created for Admin review.");router.refresh();}
  catch{setError("Proposal was not saved. Check eligibility and details.");}
  finally{setBusy(false);}
 }
 return <section className="rounded-xl border bg-white p-5 space-y-3"><h2 className="font-semibold">Propose a course</h2>
 {error&&<p role="alert" className="text-red-700">{error}</p>}{notice&&<p role="status" className="text-green-700">{notice}</p>}
 {!loading&&scopes.length===0&&<p className="text-sm">Apply for teaching eligibility before proposing a course.</p>}
 {scopes.length>0&&<form className="grid gap-3" onSubmit={e=>{e.preventDefault();void submit();}}>
 <label>Approved subject and level<select className="block w-full rounded border p-2" required value={selected} onChange={e=>setSelected(e.target.value)}><option value="">Choose scope</option>{scopes.map((s,i)=><option key={s.subjectCode+":"+s.level} value={i}>{s.subjectCode} · Level {s.level}</option>)}</select></label>
 <label>Title<input required minLength={3} maxLength={150} className="block w-full rounded border p-2" value={title} onChange={e=>setTitle(e.target.value)}/></label>
 <label>Description<textarea required maxLength={3000} className="block w-full rounded border p-2" value={description} onChange={e=>setDescription(e.target.value)}/></label>
 <button disabled={busy||selected===""} type="submit" className="rounded bg-primary p-3 text-white disabled:opacity-50">Propose course</button>
 </form>}</section>;
}
