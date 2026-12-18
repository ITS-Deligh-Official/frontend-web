"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { CalendarDays, GraduationCap, UsersRound } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  campusEnrollmentService,
  type GovernedBatch,
} from "@/services/campus-enrollment.service";

function availability(batch: GovernedBatch) {
  // Public and institutional occupancy are counted independently in V10.
  return Math.max(0, batch.totalSeats - batch.reservedSeats - batch.publicOccupiedSeats);
}

function friendlyError(error: unknown) {
  if (error && typeof error === "object" && "response" in error) {
    const response = (error as { response?: { data?: { message?: string } } }).response;
    if (response?.data?.message) return response.data.message;
  }
  return error instanceof Error ? error.message : "Unable to enroll. Please try again.";
}

export default function StudentCampusBatchesPage() {
  const [batches, setBatches] = useState<GovernedBatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [workingId, setWorkingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      setError(null);
      const items = await campusEnrollmentService.list();
      setBatches(items);
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void reload(); }, [reload]);

  async function enroll(batch: GovernedBatch) {
    if (workingId) return;
    setWorkingId(batch.id);
    setError(null);
    try {
      const result = await campusEnrollmentService.enroll(batch.id);
      toast.success(result.alreadyEnrolled ? "You are already in this batch." : "Batch enrollment confirmed.");
      await reload();
    } catch (err) {
      const message = friendlyError(err);
      // Refresh occupancy after a concurrent enrollment conflict, then show error.
      await reload();
      setError(message);
    } finally {
      setWorkingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-display text-3xl font-bold text-primary">Campus Batches</h1>
        <p className="mt-1 text-sm text-grey-60">
          Join an Admin-approved learning cohort. Institution-reserved and private seats require
          a separately verified roster and consent. See Institution Membership below.
        </p>
      </header>

      {error && <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {loading && <Card className="p-6 text-sm text-grey-60">Loading published batches…</Card>}
      {!loading && !error && batches.length === 0 && (
        <Card className="p-8 text-sm text-grey-60">No published public-access batches are available yet.</Card>
      )}

      {!loading && batches.map((batch) => {
        const open = availability(batch);
        return (
          <Card key={batch.id} className="space-y-4 p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1">
                <h2 className="font-display text-xl font-bold text-primary">{batch.name}</h2>
                <p className="text-sm font-semibold text-secondary">{batch.courseTitle}</p>
                <p className="flex items-center gap-2 text-sm text-grey-60"><GraduationCap className="h-4 w-4" /> {batch.trainerName}</p>
              </div>
              <span className="rounded-lg bg-grey-10 px-3 py-1 text-xs font-semibold text-grey-70">
                {batch.audience === "SHARED" ? "Shared institution + public" : "Open for All"}
              </span>
            </div>
            <div className="flex flex-wrap gap-5 text-sm text-grey-70">
              <span className="flex items-center gap-2"><CalendarDays className="h-4 w-4" /> {batch.startDate ?? "Start TBD"} – {batch.endDate ?? "End TBD"}</span>
              <span className="flex items-center gap-2"><UsersRound className="h-4 w-4" /> {open} public seats remaining</span>
            </div>
            <Button size="sm" disabled={Boolean(workingId) || batch.enrolled || open === 0} onClick={() => void enroll(batch)}>
              {workingId === batch.id ? "Enrolling…" : batch.enrolled ? "Already enrolled" : open === 0 ? "Public seats full" : "Enroll in batch"}
            </Button>
          </Card>
        );
      })}
    </div>
  );
}
