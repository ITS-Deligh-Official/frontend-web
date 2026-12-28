"use client";
import { useEffect, useState } from "react";
import Link from "next/link";

type Row={id:string;email:string;fullName:string;status:string;createdAt:string;organizationId:string|null;
  organizationName:string|null;organizationStatus:string|null;approvalStatus:string;representativeActive:boolean;onboardedAt:string|null};
type Org={id:string;name:string;code:string;status:string};
type Action="REVIEWED"|"DECLINED"|"ONBOARD"|"APPROVE";
const CONTROL="/api/backend/v1/super-admin/control-v2";
const ROOT=CONTROL+"/institution-requests";
const APPROVAL="/api/backend/v1/admin/campus/institutions";
async function api<T>(path:string,body?:unknown,signal?:AbortSignal):Promise<T>{
  const r=await fetch(path,{cache:"no-store",credentials:"same-origin",signal,
    ...(body===undefined?{}:{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)})});
  const j=await r.json().catch(()=>null);
  if(r.status===401)throw Error("Your session expired. Sign in again.");
  if(r.status===403)throw Error("Your account is not authorized for this action.");
  if(!r.ok||j?.success!==true)throw Error(typeof j?.message==="string"?j.message:"Request could not be completed.");
  return j.data as T;
}
export default function Page(){
  const [rows,setRows]=useState<Row[]>([]),[orgs,setOrgs]=useState<Org[]>([]),[page,setPage]=useState(0),
    [total,setTotal]=useState(0),[error,setError]=useState(""),[notice,setNotice]=useState(""),
    [busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[reload,setReload]=useState(0),
    [selected,setSelected]=useState<{id:string;action:Action}|null>(null),[reason,setReason]=useState(""),
    [organizationId,setOrganizationId]=useState(""),[orgError,setOrgError]=useState("");
  useEffect(()=>{
    const ac=new AbortController();setLoading(true);setError("");
    api<{items:Row[];totalItems:number}>(ROOT+"?page="+page+"&size=25",undefined,ac.signal)
      .then(data=>{if(!ac.signal.aborted){setRows(data.items);setTotal(data.totalItems);}})
      .catch(e=>{if(!ac.signal.aborted){setRows([]);setError(e.message);}})
      .finally(()=>{if(!ac.signal.aborted)setLoading(false);});
    return()=>ac.abort();
  },[page,reload]);
  useEffect(()=>{
    if(selected?.action!=="ONBOARD")return;
    const ac=new AbortController();setOrgs([]);setOrgError("");
    api<Org[]>(CONTROL+"/organizations",undefined,ac.signal)
      .then(data=>{if(!ac.signal.aborted)setOrgs(data.filter(o=>o.status==="active"));})
      .catch(e=>{if(!ac.signal.aborted)setOrgError(e.message);});
    return()=>ac.abort();
  },[selected]);
  function choose(id:string,action:Action){setSelected({id,action});setReason("");setOrganizationId("");setOrgError("");setNotice("");setError("");}
  async function submit(row:Row){
    if(busy||!selected||selected.id!==row.id||reason.trim().length<12)return;
    const action=selected.action;
    if(action==="ONBOARD"&&!organizationId)return;
    setBusy(true);setError("");setNotice("");
    try{
      if(action==="ONBOARD")await api(ROOT+"/"+encodeURIComponent(row.id)+"/onboard",{organizationId,reason:reason.trim()});
      else if(action==="APPROVE"){
        if(!row.organizationId)return;
        await api(APPROVAL+"/"+encodeURIComponent(row.organizationId)+"/review",{approve:true,reason:reason.trim()});
      }else await api(ROOT+"/"+encodeURIComponent(row.id)+"/review",{decision:action,reason:reason.trim()});
      setNotice(action==="ONBOARD"?"Representative linked. Check the organization's approval status before granting access.":"Decision saved and audited.");
      setSelected(null);setReason("");setReload(x=>x+1);
    }catch(e){setError(e instanceof Error?e.message:"Request could not be confirmed.");}
    finally{setBusy(false);}
  }
  const button="rounded-lg border px-3 py-2 text-sm disabled:opacity-50";
  return <section className="space-y-4">
    <Link href="/super-admin/organizations" className="text-sm text-secondary underline">Organizations</Link>
    <h1 className="text-2xl font-semibold text-primary">Institution onboarding requests</h1>
    <p className="text-sm text-grey-60">Review the enquiry, authorize its verified representative, and separately approve the institution. No Google enquiry grants access by itself.</p>
    {error&&<p role="alert" className="rounded-lg bg-red-50 p-3 text-red-700">{error}</p>}
    {notice&&<p role="status" className="rounded-lg bg-green-50 p-3 text-green-800">{notice}</p>}
    {loading?<p role="status">Loading requests…</p>:rows.length===0&&!error?<p>No requests yet.</p>:
      <div className="space-y-3">{rows.map(row=>{
        const form=selected?.id===row.id?selected:null;
        return <article key={row.id} className="rounded-xl border border-grey-20 bg-white p-4 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div><p className="font-medium">{row.fullName}</p><p className="break-all text-sm">{row.email}</p></div>
            <span className="rounded-full bg-grey-5 px-3 py-1 text-xs font-semibold">{row.status}</span>
          </div>
          {row.organizationId&&<div className="rounded-lg bg-grey-5 p-3 text-sm space-y-1">
            <p>Organization: <strong>{row.organizationName}</strong> ({row.organizationStatus})</p>
            <p>Representative: {row.representativeActive?"Active and verified":"Inactive, revoked or unavailable"}</p>
            <p>Institution approval: <strong>{row.approvalStatus}</strong></p>
            <p>Access: {row.representativeActive&&row.organizationStatus==="active"&&row.approvalStatus==="APPROVED"?"Institution approved":"Not currently authorized"}</p>
          </div>}
          {form?<div className="space-y-3">
            {form.action==="ONBOARD"&&<>
              <p className="text-sm">The applicant must already own an active, email-verified Campus account with this exact email. Select the verified organization; create it in Organizations first if necessary.</p>
              <label className="block text-sm font-medium">Active organization
                <select value={organizationId} onChange={e=>setOrganizationId(e.target.value)} className="mt-1 w-full rounded-lg border p-2">
                  <option value="">Select organization</option>{orgs.map(o=><option key={o.id} value={o.id}>{o.name} ({o.code})</option>)}
                </select>
              </label>{orgError&&<p role="alert" className="text-sm text-red-700">{orgError}</p>}
            </>}
            {form.action==="APPROVE"&&<p className="text-sm">Approval enables the authorized institution&apos;s roster and eligible batch operations. Confirm the verification checks before proceeding.</p>}
            <label className="block text-sm font-medium">Audit reason (12–500 characters)
              <textarea maxLength={500} value={reason} onChange={e=>setReason(e.target.value)} className="mt-1 w-full rounded-lg border p-2"/>
            </label>
            <div className="flex flex-wrap gap-3">
              <button disabled={busy||reason.trim().length<12||(form.action==="ONBOARD"&&!organizationId)} onClick={()=>void submit(row)} className="rounded-lg bg-secondary px-3 py-2 text-white disabled:opacity-50">Confirm {form.action==="ONBOARD"?"representative":form.action==="APPROVE"?"approval":form.action==="REVIEWED"?"review":"decline"}</button>
              <button disabled={busy} onClick={()=>setSelected(null)} className={button}>Cancel</button>
            </div>
          </div>:<div className="flex flex-wrap gap-2">
            {row.status==="PENDING"&&<><button disabled={busy} onClick={()=>choose(row.id,"REVIEWED")} className={button}>Review request</button><button disabled={busy} onClick={()=>choose(row.id,"DECLINED")} className={button}>Decline</button></>}
            {row.status==="REVIEWED"&&!row.organizationId&&<button disabled={busy} onClick={()=>choose(row.id,"ONBOARD")} className={button}>Authorize representative</button>}
            {row.organizationId&&row.representativeActive&&row.organizationStatus==="active"&&row.approvalStatus!=="APPROVED"&&<button disabled={busy} onClick={()=>choose(row.id,"APPROVE")} className={button}>Approve institution</button>}
          </div>}
        </article>;
      })}</div>}
    <div className="flex flex-wrap items-center gap-3"><button disabled={page===0||loading||busy} onClick={()=>{setSelected(null);setPage(x=>x-1);}} className={button}>Previous</button><span className="text-sm">Page {page+1} · {total} requests</span><button disabled={loading||busy||(page+1)*25>=total} onClick={()=>{setSelected(null);setPage(x=>x+1);}} className={button}>Next</button><button disabled={busy||loading} onClick={()=>setReload(x=>x+1)} className={button}>Refresh</button></div>
  </section>;
}
