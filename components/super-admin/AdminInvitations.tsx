"use client";
import {useCallback,useEffect,useState} from "react";
type Invitation={id:string,email:string,fullName:string,status:string,expiresAt:string};
const endpoint="/api/backend/v1/super-admin/control-v2/admin-invitations";
export default function AdminInvitations(){
  const [rows,setRows]=useState<Invitation[]>([]);
  const [name,setName]=useState(""),[email,setEmail]=useState(""),[reason,setReason]=useState("");
  const [notice,setNotice]=useState(""),[error,setError]=useState(""),[busy,setBusy]=useState(false);
  const get=useCallback(async()=>{
    const r=await fetch(endpoint,{cache:"no-store"});
    const b=await r.json();
    if(!r.ok||!b.success)throw new Error(b.message||"Unable to load invitations");
    setRows(b.data);
  },[]);
  useEffect(()=>{get().catch(e=>setError(e.message));},[get]);
  async function action(path:string,body:unknown,message:string){
    setBusy(true);setError("");setNotice("");
    try{
      const r=await fetch(endpoint+path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
      const b=await r.json();
      if(!r.ok||!b.success)throw new Error(b.message||"Unable to complete request");
      setNotice(message);await get();
    }catch(e){setError(e instanceof Error?e.message:"Request failed");}
    finally{setBusy(false);}
  }
  return <section className="rounded-[22px] border border-slate-200 bg-white p-5 shadow-sm">
    <h2 className="text-lg font-semibold">Invite new administrator</h2>
    <p className="mb-4 text-sm text-slate-600">Send a single-use invitation to a new email address. Admin access is granted only after the recipient sets their password.</p>
    {notice&&<p role="status" className="mb-2 text-sm text-green-700">{notice}</p>}
    {error&&<p role="alert" className="mb-2 text-sm text-red-700">{error}</p>}
    <form className="grid gap-3 md:grid-cols-2" onSubmit={e=>{e.preventDefault();void action("",{fullName:name,email,reason},"Invitation sent. Access is pending email acceptance.");}}>
      <label className="text-sm">Full name<input required minLength={2} maxLength={150} value={name} onChange={e=>setName(e.target.value)} className="mt-1 w-full rounded-xl border p-3"/></label>
      <label className="text-sm">Email<input required type="email" maxLength={254} value={email} onChange={e=>setEmail(e.target.value)} className="mt-1 w-full rounded-xl border p-3"/></label>
      <label className="text-sm md:col-span-2">Audit reason<input required minLength={12} maxLength={300} value={reason} onChange={e=>setReason(e.target.value)} className="mt-1 w-full rounded-xl border p-3"/></label>
      <div><button type="submit" disabled={busy} className="rounded-xl bg-indigo-700 px-4 py-2 text-white disabled:opacity-50">Send invitation</button></div>
    </form>
    <h3 className="mt-6 font-semibold">Invitations</h3>
    {rows.length===0?<p className="mt-2 text-sm text-slate-600">No invitations.</p>:rows.map(row=><div key={row.id} className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 text-sm">
      <div><strong>{row.fullName}</strong><p>{row.email}</p><p>{row.status} · Expires {new Date(row.expiresAt).toLocaleString()}</p></div>
      {row.status==="PENDING"&&<button disabled={busy||reason.trim().length<12} className="rounded-lg border px-3 py-2 disabled:opacity-50" onClick={()=>{if(window.confirm("Revoke this invitation?"))void action("/"+encodeURIComponent(row.id)+"/revoke",{reason},"Invitation revoked.");}}>Revoke invitation</button>}
    </div>)}
  </section>;
}
