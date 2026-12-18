import type { Candidate } from "@/services/recruiter/workspace.service";
import { academicMetric } from "@/services/recruiter/workspace.service";

export const primaryButton =
  "rounded-lg bg-secondary px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50";

export const secondaryButton =
  "rounded-lg border border-grey-30 bg-white px-4 py-2 text-sm font-semibold text-primary disabled:cursor-not-allowed disabled:opacity-50";

export function CandidateDetails({
  candidate,
}: {
  candidate: Candidate;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <div className="rounded-lg bg-grey-5 p-3">
        <p className="text-xs text-grey-60">
          Assessment readiness
        </p>

        <p className="mt-1 break-words font-semibold text-primary">
          {academicMetric(
            candidate.readiness_score,
            candidate.share_assessment_scores,
          )}
        </p>
      </div>

      <div className="rounded-lg bg-grey-5 p-3">
        <p className="text-xs text-grey-60">
          Best assessment score
        </p>

        <p className="mt-1 break-words font-semibold text-primary">
          {academicMetric(
            candidate.assessment_score,
            candidate.share_assessment_scores,
          )}
        </p>
      </div>

      <div className="rounded-lg bg-grey-5 p-3">
        <p className="text-xs text-grey-60">
          Learning progress
        </p>

        <p className="mt-1 break-words font-semibold text-primary">
          {academicMetric(
            candidate.progress_percent,
            candidate.share_learning_progress,
            "%",
          )}
        </p>
      </div>
    </div>
  );
}

export function CandidateVerification({
  candidate,
}: {
  candidate: Candidate;
}) {
  const label =
    !candidate.share_assessment_scores
      ? "Assessment status not shared"
      : candidate.verified_status === "verified"
        ? "Eligible assessment result verified"
        : "No verified eligible assessment result";

  return (
    <p className="text-xs text-grey-60">
      {label}
    </p>
  );
}