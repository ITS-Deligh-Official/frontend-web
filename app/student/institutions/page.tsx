"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { institutionCampusService, type ReservedBatch, type StudentInstitution } from "@/services/institution-campus.service";

function errorMessage(err: unknown): string {
  if(err && typeof err==="object" && "response" in err) {
    const r=(err as {response?:{data?:{message?:string}}}).response;
    if(r?.data?.message)return r.data.message;
  }
  return err instanceof Error?err.message:"Request failed";
}
export default function StudentInstitutionsPage() {
  const [token,setToken]=useState("");
  const [memberships,setMemberships]=useState<StudentInstitution[]>([]);
  const [batches,setBatches]=useState<ReservedBatch[]>([]);
  const [busy,setBusy]=useState(false);
  const [loading,setLoading]=useState(true);
  const [loaded,setLoaded]=useState(false);
  const mutationLock=useRef(false);
  const loadGeneration=useRef(0);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const refresh=useCallback(async()=>{
    const generation=++loadGeneration.current;

    setLoading(true);
    setLoaded(false);
    setMemberships([]);
    setBatches([]);
    setError("");

    try {
      const [m,b]=await Promise.all([
        institutionCampusService.memberships(),
        institutionCampusService.batches(),
      ]);

      if (!Array.isArray(m) || !Array.isArray(b)) {
        throw new Error("Invalid institution membership response.");
      }

      if (generation===loadGeneration.current) {
        setMemberships(m);
        setBatches(b);
        setLoaded(true);
      }
    } catch(err) {
      if (generation===loadGeneration.current) {
        setError(errorMessage(err));
      }
    } finally {
      if (generation===loadGeneration.current) {
        setLoading(false);
      }
    }
  },[]);
  useEffect(()=>{
    void refresh();
    return ()=>{loadGeneration.current+=1;};
  },[refresh]);
  async function accept(e:React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (mutationLock.current || !loaded || loading) return;

    const invitation=token.trim();

    if (!invitation || invitation.length>90) {
      setError("Enter a valid private invitation token.");
      return;
    }

    mutationLock.current=true;
    setBusy(true);
    setError("");
    setNotice("");

    try {
      const result=await institutionCampusService.accept(invitation);

      if (
        !result ||
        typeof result.institutionId!=="string" ||
        result.status!=="ACTIVE"
      ) {
        throw new Error(
          "Unexpected invitation response. Refresh to verify membership.",
        );
      }

      setToken("");
      setNotice(
        "Institution membership accepted with your verified identity.",
      );

      await refresh();
    } catch(err) {
      setError(errorMessage(err));
      setLoaded(false);
      setMemberships([]);
      setBatches([]);
    } finally {
      mutationLock.current=false;
      setBusy(false);
    }
  }

  async function enroll(batchId:string) {
    if (mutationLock.current || !loaded || loading) return;

    const batch=batches.find(item=>item.id===batchId);

    if (
      !batch ||
      batch.enrolled ||
      batch.occupiedReservedSeats>=batch.reservedSeats
    ) return;

    if (!window.confirm(`Enroll in ${batch.name}?`)) return;

    mutationLock.current=true;
    setBusy(true);
    setError("");
    setNotice("");

    try {
      const result=await institutionCampusService.enroll(batchId);

      if (
        !result ||
        result.batchId!==batchId ||
        result.enrolled!==true
      ) {
        throw new Error(
          "Unexpected enrollment response. Refresh to verify seat status.",
        );
      }

      setNotice(
        result.alreadyEnrolled
          ? "Already enrolled in this batch."
          : "Institution seat confirmed.",
      );

      await refresh();
    } catch(err) {
      setError(errorMessage(err));
      setLoaded(false);
      setMemberships([]);
      setBatches([]);
    } finally {
      mutationLock.current=false;
      setBusy(false);
    }
  }
  return <main className="space-y-6">
    <header><h1 className="font-display text-3xl font-bold text-primary">Institution Membership</h1>
      <p className="mt-1 text-sm text-grey-60">Your institutional affiliation is separate from your permanent student profile. Join only when an approved institution invites your verified email.</p></header>
    {error && <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    <button type="button"
      disabled={busy||loading}
      onClick={()=>void refresh()}
      className="rounded-lg border border-grey-30 px-4 py-2 text-sm font-semibold disabled:opacity-50">
      Refresh institution records
    </button>
    {!loading&&!loaded&&(
      <p className="text-sm text-grey-60">
        Institution records are unavailable. Refresh before making changes.
      </p>
    )}
    {notice && <p role="status" className="rounded-lg border border-grey-20 p-3 text-sm">{notice}</p>}
    <section className="rounded-xl border border-grey-20 bg-white p-5"><h2 className="text-xl font-semibold">Accept an invitation</h2>
      <form className="mt-3 flex flex-wrap gap-3" onSubmit={e=>void accept(e)}>
        <label className="min-w-60 flex-1 text-sm font-medium">Private single-use invitation token
          <input className="mt-1 w-full rounded-lg border border-grey-20 p-2" type="text" autoComplete="off" value={token} onChange={e=>setToken(e.target.value)} maxLength={90} required /></label>
        <button className="self-end rounded-lg bg-secondary px-4 py-2 text-sm font-semibold text-white disabled:opacity-50" type="submit" disabled={busy||loading||!loaded||!token.trim()}>Join institution</button>
      </form></section>
    <section className="rounded-xl border border-grey-20 bg-white p-5"><h2 className="text-xl font-semibold">My approved institutions</h2>
      {loading ? <p className="mt-2 text-sm text-grey-60">Loading…</p> : !loaded ? null : memberships.length===0 ? <p className="mt-2 text-sm text-grey-60">No accepted institution memberships.</p> : <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">{memberships.map(m=><li key={m.id}>{m.name}</li>)}</ul>}
    </section>
    <section className="space-y-3"><h2 className="text-xl font-semibold">Reserved learning batches</h2>
      {!loading&&loaded&&batches.length===0&&<p className="text-sm text-grey-60">No institution-reserved cohorts available yet.</p>}
      {batches.map(b=><div key={b.id} className="rounded-xl border border-grey-20 bg-white p-5">
        <h3 className="font-semibold">{b.name}</h3><p className="text-sm text-grey-60">{b.courseTitle} · {b.institutionName} · {b.audience==="SHARED"?"Shared":"Private"}</p>
        <p className="mt-2 text-sm">{Math.max(0,b.reservedSeats-b.occupiedReservedSeats)} institution seats available</p>
        <button className="mt-3 rounded-lg bg-secondary px-4 py-2 text-sm font-semibold text-white disabled:opacity-50" disabled={busy||loading||!loaded||b.enrolled||b.occupiedReservedSeats>=b.reservedSeats} onClick={()=>void enroll(b.id)}>{b.enrolled?"Already enrolled":"Enroll in reserved seat"}</button>
      </div>)}
    </section>
  </main>;
}
