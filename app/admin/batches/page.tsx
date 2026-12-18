"use client";

import { useCallback, useEffect, useState } from "react";
import { governanceService, type TrainerApplication, type BatchRequest, type GovernedDraft } from "@/services/governance.service";

const inputClass = "w-full rounded-lg border border-grey-20 bg-white px-3 py-2 text-sm focus:border-secondary outline-none";
const buttonClass = "rounded-lg bg-secondary px-4 py-2 text-sm font-semibold text-white disabled:opacity-50";
const panelClass = "rounded-xl border border-grey-20 bg-white p-5";
type Audience = "OPEN_FOR_ALL" | "SHARED" | "BOOK_FOR_INSTITUTION";
type DecisionForm = { reason: string; audience: Audience; institutionId: string; totalSeats: number; reservedSeats: number; purchasedSeats: number; windowDays: number };
const defaults: DecisionForm = { reason: "", audience: "OPEN_FOR_ALL", institutionId: "", totalSeats: 120, reservedSeats: 0, purchasedSeats: 0, windowDays: 7 };
function getError(error: unknown) {
  if (error && typeof error === "object" && "response" in error) {
    const response = (error as { response?: { data?: { message?: string } } }).response;
    if (response?.data?.message) return response.data.message;
  }
  return error instanceof Error ? error.message : "Operation failed";
}

export default function AdminGovernancePage() {
  const [applications, setApplications] = useState<TrainerApplication[]>([]);
  const [requests, setRequests] = useState<BatchRequest[]>([]);
  const [drafts, setDrafts] = useState<GovernedDraft[]>([]);
  const [institutions, setInstitutions] = useState<{id:string;name:string}[]>([]);
  const [courseCandidates, setCourseCandidates] = useState<{id:string;title:string;trainerName:string}[]>([]);
  const [courseId, setCourseId] = useState("");
  const [courseSubject, setCourseSubject] = useState("COMMUNICATION");
  const [courseLevel, setCourseLevel] = useState(1);
  const [form, setForm] = useState<Record<string,DecisionForm>>({});
  const [reviews, setReviews] = useState<Record<string,string>>({});
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const refresh = useCallback(async () => {
    try {
      const [a,b,c,d,e] = await Promise.all([
        governanceService.pendingTrainerApplications(), governanceService.pendingBatchRequests(),
        governanceService.pendingDrafts(), governanceService.activeInstitutions(), governanceService.courseScopeCandidates(),
      ]);
      setApplications(a); setRequests(b); setDrafts(c); setInstitutions(d); setCourseCandidates(e);
    } catch(e) { setError(getError(e)); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);
  const entry = (id:string) => form[id] ?? defaults;
  const edit = (id:string, field:keyof DecisionForm, value:string | number) => {
    setForm((prev) => ({ ...prev, [id]: { ...(prev[id] ?? defaults), [field]:value } }));
  };
  async function execute(run:() => Promise<unknown>, notice:string) {
    setBusy(true);setError("");setSuccess("");
    try { await run();setSuccess(notice);await refresh(); }
    catch(e){setError(getError(e));}
    finally{setBusy(false);}
  }
  const documents = (a:TrainerApplication) => ([...(a.demoVideoUrls ?? []),...(a.documentUrls ?? [])]);
  return <div className="space-y-7">
    <div><h1 className="font-display text-3xl font-bold">Batch & Teaching Governance</h1>
      <p className="mt-1 text-sm text-grey-60">Admin decisions control trainer scope, batch audience, capacity and final publication. Review submitted evidence independently before approval.</p>
    </div>
    {loading && <p className="text-sm text-grey-60">Loading review queues…</p>}
    {error && <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {success && <p role="status" className="rounded-lg border border-green-300 bg-green-50 p-3 text-sm text-green-800">{success}</p>}

    <section className="space-y-3" aria-labelledby="trainerQueue">
      <h2 id="trainerQueue" className="text-xl font-bold">Trainer qualification applications ({applications.length})</h2>
      {applications.length===0 && !loading && <p className={panelClass}>No pending trainer applications.</p>}
      {applications.map((a)=><div key={a.id} className={panelClass}>
        <h3 className="font-semibold">{a.trainerName} · {a.subjectCode} · Level {a.level}</h3>
        <p className="mt-2 whitespace-pre-wrap text-sm text-grey-60">{a.qualificationSummary}</p>
        <p className="mt-3 text-xs font-semibold uppercase text-grey-60">Submitted evidence references (not pre-verified)</p>
        <ul className="mt-1 space-y-1 text-sm">{documents(a).map((url,idx)=><li key={`${url}-${idx}`} className="break-all"><a target="_blank" rel="noopener noreferrer" className="text-secondary underline" href={url}>Evidence {idx+1}</a></li>)}</ul>
        <label className="mt-4 block text-sm font-semibold">Decision reason (required, 8+ characters)
          <textarea className={`${inputClass} mt-1`} rows={2} minLength={8} value={reviews[a.id]??""} onChange={e=>setReviews(prev=>({...prev,[a.id]:e.target.value}))}/>
        </label>
        <div className="mt-2 flex flex-wrap gap-2">
          <button className={buttonClass} disabled={busy||(reviews[a.id]??"").trim().length<8} onClick={()=>void execute(()=>governanceService.reviewTrainerApplication(a.id,true,reviews[a.id]),"Teaching eligibility approved with recorded reason.")}>Approve eligibility (365 days)</button>
          <button className="rounded-lg border border-grey-30 px-4 py-2 text-sm font-semibold disabled:opacity-50" disabled={busy||(reviews[a.id]??"").trim().length<8} onClick={()=>void execute(()=>governanceService.reviewTrainerApplication(a.id,false,reviews[a.id]),"Trainer application rejected with reason.")}>Reject</button>
        </div>
      </div>)}
    </section>

    <section className="space-y-3" aria-labelledby="courseScopeQueue">
      <h2 id="courseScopeQueue" className="text-xl font-bold">Bind approved courses to teaching scope</h2>
      <div className={panelClass}>
        <p className="mb-3 text-sm text-grey-60">A published course cannot be used for a governed batch until its exact teaching subject and level are reviewed and bound here. Binding is immutable.</p>
        <form className="grid gap-3 md:grid-cols-3" onSubmit={event=>{event.preventDefault();void execute(()=>governanceService.bindCourseScope(courseId,courseSubject.trim().toUpperCase(),courseLevel),"Published course scope bound.");}}>
          <label className="text-sm font-semibold">Published course<select className={`${inputClass} mt-1`} value={courseId} required onChange={e=>setCourseId(e.target.value)}>
            <option value="">Choose course</option>{courseCandidates.map(c=><option key={c.id} value={c.id}>{c.title} — {c.trainerName}</option>)}
          </select></label>
          <label className="text-sm font-semibold">Subject code<input className={`${inputClass} mt-1`} required value={courseSubject} onChange={e=>setCourseSubject(e.target.value)}/></label>
          <label className="text-sm font-semibold">Level (1–10)<input type="number" min={1} max={10} className={`${inputClass} mt-1`} required value={courseLevel} onChange={e=>setCourseLevel(Number(e.target.value))}/></label>
          <div className="md:col-span-3"><button className={buttonClass} type="submit" disabled={busy||!courseId}>Bind course scope</button></div>
        </form>
      </div>
    </section>

    <section className="space-y-3" aria-labelledby="batchQueue">
      <h2 id="batchQueue" className="text-xl font-bold">Pending batch allocations ({requests.length})</h2>
      {requests.length===0&&!loading && <p className={panelClass}>No pending batch requests.</p>}
      {requests.map((r)=>{
        const f=entry(r.id);
        const institution=f.audience!=="OPEN_FOR_ALL";
        return <div className={panelClass} key={r.id}>
          <h3 className="font-semibold">{r.title} — {r.trainerName}</h3>
          <p className="mt-1 text-sm text-grey-60">{r.subjectCode} · Level {r.level} · {r.startDate ?? ""} → {r.endDate ?? ""}</p>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            <label className="text-sm font-semibold">Batch For<select className={`${inputClass} mt-1`} value={f.audience} onChange={e=>edit(r.id,"audience",e.target.value)}>
              <option value="OPEN_FOR_ALL">Open for All</option><option value="SHARED">Shared: institution + public</option><option value="BOOK_FOR_INSTITUTION">Book for Institution (private)</option>
            </select></label>
            {institution && <label className="text-sm font-semibold">Institution<select className={`${inputClass} mt-1`} value={f.institutionId} onChange={e=>edit(r.id,"institutionId",e.target.value)}>
              <option value="">Select verified organization</option>{institutions.map(org=><option value={org.id} key={org.id}>{org.name}</option>)}
            </select></label>}
            <label className="text-sm font-semibold">Total seats (1–120)<input type="number" min={1} max={120} className={`${inputClass} mt-1`} value={f.totalSeats} onChange={e=>edit(r.id,"totalSeats",Number(e.target.value))}/></label>
            {f.audience==="SHARED" && <label className="text-sm font-semibold">Institution reserved seats<input type="number" min={1} max={Math.max(1,f.totalSeats-1)} className={`${inputClass} mt-1`} value={f.reservedSeats} onChange={e=>edit(r.id,"reservedSeats",Number(e.target.value))}/></label>}
            <label className="text-sm font-semibold">Creation window (days, max 30)<input type="number" min={1} max={30} className={`${inputClass} mt-1`} value={f.windowDays} onChange={e=>edit(r.id,"windowDays",Number(e.target.value))}/></label>
            <label className="text-sm font-semibold md:col-span-2">Decision reason<textarea className={`${inputClass} mt-1`} rows={2} value={f.reason} onChange={e=>edit(r.id,"reason",e.target.value)} minLength={8}/></label>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button disabled={busy||f.reason.trim().length<8||(institution&&!f.institutionId)} className={buttonClass}
              onClick={()=>void execute(()=>{
                const reserved=f.audience==="BOOK_FOR_INSTITUTION"?f.totalSeats:f.audience==="SHARED"?f.reservedSeats:0;
                const now=new Date();
                return governanceService.reviewBatchRequest(r.id,{
                  approve:true,reason:f.reason,audience:f.audience,institutionId:institution?f.institutionId:null,
                  totalSeats:f.totalSeats,reservedSeats:reserved,purchasedSeats:reserved,
                  institutionCapacityExceptionApproved:false,
                  creationOpensAt:now.toISOString(),creationClosesAt:new Date(now.getTime()+f.windowDays*86400000).toISOString(),
                });
              },"Admin allocation approved. Trainer can create an allocated draft within the window.")}>Approve allocation</button>
            <button disabled={busy||f.reason.trim().length<8} className="rounded-lg border border-grey-30 px-4 py-2 text-sm font-semibold disabled:opacity-50"
              onClick={()=>void execute(()=>governanceService.reviewBatchRequest(r.id,{approve:false,reason:f.reason}),"Batch request rejected.")}>Reject</button>
          </div>
        </div>;
      })}
    </section>

    <section className="space-y-3" aria-labelledby="draftQueue">
      <h2 id="draftQueue" className="text-xl font-bold">Governed batches awaiting publication ({drafts.length})</h2>
      {drafts.length===0&&!loading&&<p className={panelClass}>No draft batches awaiting publication.</p>}
      {drafts.map((d)=><div className={`${panelClass} flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between`} key={d.id}>
        <div><p className="font-semibold">{d.name}</p><p className="text-sm text-grey-60">{d.trainerName} · {d.audience} · {d.capacity} seats</p></div>
        <button className={buttonClass} disabled={busy} onClick={()=>void execute(()=>governanceService.publishBatch(d.id),"Approved batch published.")}>Publish batch</button>
      </div>)}
    </section>
  </div>;
}
