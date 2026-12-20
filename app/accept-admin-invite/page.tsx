"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
export default function AcceptAdminInvite(){
  const [token,setToken]=useState(""),[password,setPassword]=useState(""),[confirm,setConfirm]=useState("");
  const [busy,setBusy]=useState(false),[done,setDone]=useState(false),[error,setError]=useState("");
  useEffect(()=>{const t=new URLSearchParams(window.location.hash.slice(1)).get("token")||"";if(t){setToken(t);window.history.replaceState(null,"",window.location.pathname);}},[]);
  async function submit(){
    setError("");
    if(password!==confirm){setError("Passwords do not match.");return;}
    if(!/^[A-Za-z0-9_-]{43}$/.test(token)){setError("Invalid invitation.");return;}
    if(new TextEncoder().encode(password).length>72){setError("Password exceeds maximum length.");return;}
    setBusy(true);
    try{
      const r=await fetch("/api/backend/v1/auth/admin-invitations/accept",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({token,password})});
      const b=await r.json();
      if(!r.ok||!b.success)throw new Error(b.message||"Invitation could not be accepted");
      setPassword("");setConfirm("");setToken("");setDone(true);
    }catch(e){setError(e instanceof Error?e.message:"Request failed");}
    finally{setBusy(false);}
  }
  return <main className="mx-auto mt-16 max-w-lg rounded-2xl border bg-white p-8">
    <h1 className="text-2xl font-bold text-primary">Administrator invitation</h1>
    {done?<><p className="mt-4">Your administrator account is verified.</p><Link className="mt-4 block text-secondary underline" href="/login">Sign in</Link></>:<>
      <p className="my-4 text-sm">Set a unique password (12+ characters, upper and lowercase letters, number and symbol).</p>
      {error&&<p role="alert" className="text-red-700">{error}</p>}
      <form className="space-y-4" onSubmit={e=>{e.preventDefault();void submit();}}>
        <label className="block text-sm">Password<input required minLength={12} type="password" autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} className="mt-1 w-full rounded border p-3"/></label>
        <label className="block text-sm">Confirm password<input required type="password" autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)} className="mt-1 w-full rounded border p-3"/></label>
        <button disabled={busy||!token} className="rounded bg-primary px-4 py-2 text-white disabled:opacity-50" type="submit">Activate admin account</button>
      </form></>}
  </main>;
}
