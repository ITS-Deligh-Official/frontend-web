"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { governanceService, type TrainerApplication, type BatchRequest } from "@/services/governance.service";

type CourseOption = { id: string; title: string; subjectCode: string; level: number };
const inputClass = "w-full rounded-lg border border-grey-20 bg-white px-3 py-2 text-sm outline-none focus:border-secondary";
const btnClass = "rounded-lg bg-secondary px-4 py-2 text-sm font-semibold text-white disabled:opacity-50";

function apiMessage(error: unknown): string {
  if (error && typeof error === "object" && "response" in error) {
    const response = (error as { response?: { data?: { message?: string } } }).response;
    if (response?.data?.message) return response.data.message;
  }
  return error instanceof Error ? error.message : "Request failed. Please try again.";
}

export default function TrainerGovernancePage() {
  const [applications, setApplications] = useState<TrainerApplication[]>([]);
  const [requests, setRequests] = useState<BatchRequest[]>([]);
  const [courses, setCourses] = useState<CourseOption[]>([]);
  const [subjectCode, setSubjectCode] = useState("COMMUNICATION");
  const [level, setLevel] = useState(1);
  const [summary, setSummary] = useState("");
  const [videoRefs, setVideoRefs] = useState(["", "", ""]);
  const [documents, setDocuments] = useState("");
  const [courseId, setCourseId] = useState("");
  const [batchTitle, setBatchTitle] = useState("");
  const [batchStart, setBatchStart] = useState("");
  const [batchEnd, setBatchEnd] = useState("");
  const [batchNote, setBatchNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const reload = useCallback(async () => {
    try {
      const [a, b, c] = await Promise.all([
        governanceService.trainerApplications(), governanceService.batchRequests(), governanceService.eligibleCourses(),
      ]);
      setApplications(a); setRequests(b);
      setCourses(c); setCourseId(prev=>c.some(course=>course.id===prev)?prev:"");
    } catch (e) { setError(apiMessage(e)); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void reload(); }, [reload]);

  async function action(work: () => Promise<unknown>, text: string) {
    setBusy(true); setError(""); setNotice("");
    try { await work(); setNotice(text); await reload(); }
    catch (e) { setError(apiMessage(e)); }
    finally { setBusy(false); }
  }

  return (
    <div className="space-y-7">
      <div>
        <h1 className="font-display text-3xl font-bold">Teaching & Batch Governance</h1>
        <p className="mt-1 text-sm text-grey-60">Your qualifications are reviewed before you may request a supervised batch. An Admin makes every allocation decision.</p>
        <Link href="/trainer/batches" className="mt-2 inline-block text-sm font-semibold text-secondary underline">My assigned batches</Link>
      </div>
      {error && <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {notice && <p role="status" className="rounded-lg border border-green-300 bg-green-50 p-3 text-sm text-green-800">{notice}</p>}
      {loading ? <p className="text-sm text-grey-60">Loading verified information…</p> : null}

      <section className="rounded-xl border border-grey-20 bg-white p-6">
        <h2 className="text-xl font-bold">Apply for teaching eligibility</h2>
        <p className="mb-4 mt-1 text-sm text-grey-60">Submit a qualification summary and at least three HTTPS teaching-video references. These links are evidence submitted for review, not automatically verified media uploads.</p>
        <form className="grid gap-4 md:grid-cols-2" onSubmit={(event) => { event.preventDefault(); void action(() => governanceService.submitTrainerApplication({
          subjectCode: subjectCode.trim().toUpperCase(), level, qualificationSummary: summary,
          demoVideoUrls: videoRefs.map((v) => v.trim()), documentUrls: documents.split(/\r?\n/).map((v) => v.trim()).filter(Boolean),
        }), "Application submitted for review."); }}>
          <label className="text-sm font-semibold">Subject code<input className={`${inputClass} mt-1`} required value={subjectCode} onChange={(e) => setSubjectCode(e.target.value)} /></label>
          <label className="text-sm font-semibold">Teaching level (1–10)<input type="number" min={1} max={10} className={`${inputClass} mt-1`} required value={level} onChange={(e) => setLevel(Number(e.target.value))} /></label>
          <label className="text-sm font-semibold md:col-span-2">Qualifications and experience<textarea minLength={30} maxLength={3000} required rows={4} className={`${inputClass} mt-1`} value={summary} onChange={(e) => setSummary(e.target.value)} /></label>
          {videoRefs.map((url, i) => <label key={i} className="text-sm font-semibold md:col-span-2">Teaching demo video {i + 1}<input type="url" required className={`${inputClass} mt-1`} placeholder="https://..." value={url} onChange={(e) => setVideoRefs((prev) => prev.map((v, j) => j === i ? e.target.value : v))} /></label>)}
          <label className="text-sm font-semibold md:col-span-2">Qualification document references (HTTPS, one per line)<textarea rows={2} className={`${inputClass} mt-1`} value={documents} onChange={(e) => setDocuments(e.target.value)} /></label>
          <div className="md:col-span-2"><button className={btnClass} type="submit" disabled={busy}>{busy ? "Submitting…" : "Submit eligibility application"}</button></div>
        </form>
        <div className="mt-6 space-y-2" aria-label="My application history">
          {applications.length ? applications.map((a) => <p key={a.id} className="rounded-lg bg-grey-5 p-3 text-sm"><strong>{a.subjectCode} · Level {a.level}</strong> — {a.status} {a.reviewNote ? `· ${a.reviewNote}` : ""}</p>) : <p className="text-sm text-grey-60">No submitted applications yet.</p>}
        </div>
      </section>

      <section className="rounded-xl border border-grey-20 bg-white p-6">
        <h2 className="text-xl font-bold">Request an approved batch allocation</h2>
        <p className="mt-1 text-sm text-grey-60">Only a published, Admin-approved course and currently eligible subject/level can be requested. Seat allocation is never controlled by the trainer.</p>
        {!loading && courses.length>0 && <form className="mt-4 grid gap-4 md:grid-cols-2" onSubmit={(event) => { event.preventDefault();
          const course=courses.find(c=>c.id===courseId); if(!course)return;
          void action(() => governanceService.submitBatchRequest({
          courseId, subjectCode: course.subjectCode, level:course.level, title: batchTitle,
          note: batchNote, startDate: batchStart, endDate: batchEnd,
        }), "Batch request submitted. Admin will decide the audience and capacity."); }}>
          <label className="text-sm font-semibold md:col-span-2">Published course<select required className={`${inputClass} mt-1`} value={courseId} onChange={(e) => setCourseId(e.target.value)}><option value="">Choose an approved course</option>{courses.map((c) => <option key={c.id} value={c.id}>{c.title} · {c.subjectCode} · Level {c.level}</option>)}</select></label>
          <label className="text-sm font-semibold">Batch title<input className={`${inputClass} mt-1`} required minLength={5} maxLength={180} value={batchTitle} onChange={(e) => setBatchTitle(e.target.value)} /></label>
          <label className="text-sm font-semibold">Proposed start date<input type="date" required className={`${inputClass} mt-1`} value={batchStart} onChange={(e) => setBatchStart(e.target.value)} /></label>
          <label className="text-sm font-semibold">Proposed end date<input type="date" required className={`${inputClass} mt-1`} value={batchEnd} onChange={(e) => setBatchEnd(e.target.value)} /></label>
          <label className="text-sm font-semibold">Request note<textarea className={`${inputClass} mt-1`} maxLength={2000} value={batchNote} onChange={(e) => setBatchNote(e.target.value)} /></label>
          <div className="md:col-span-2"><button className={btnClass} disabled={busy || !courseId} type="submit">{busy ? "Submitting…" : "Request batch"}</button></div>
        </form>}
        {courses.length === 0 && !loading && <p className="mt-2 text-sm text-grey-60">Batch requests become available after approved teaching eligibility and Admin-approved course scope.</p>}
        <div className="mt-6 space-y-3">
          {requests.length ? requests.map((r) => <div key={r.id} className="rounded-lg border border-grey-20 p-3 text-sm">
            <p><strong>{r.title}</strong> — {r.status}</p>
            <p className="mt-1 text-grey-60">{r.subjectCode} · Level {r.level} {r.audience ? `· ${r.audience}` : ""}</p>
            {r.canFulfill === true && <button disabled={busy} className={`${btnClass} mt-2`} onClick={() => void action(() => governanceService.fulfillBatch(r.id), "Approved draft batch created. Admin publication is still required.")}>Create allocated draft batch</button>}
            {r.fulfilledBatchId && <p className="mt-1 text-grey-60">Draft batch: {r.fulfilledBatchId}</p>}
          </div>) : <p className="text-sm text-grey-60">No batch requests yet.</p>}
        </div>
      </section>
    </div>
  );
}
