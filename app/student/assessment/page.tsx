import AssessmentList from "@/components/dashboard/student/AssessmentList";

import { studentAssessmentService } from "@/services/student/assessment.service";

export default async function StudentAssessmentPage() {
  const assessments = await studentAssessmentService.getAssessments();

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-bold text-primary">
        Assessment
      </h1>
      <AssessmentList assessments={assessments} />
      {assessments.length === 0 && (
        <p className="text-sm text-grey-60">Join an authorized batch and wait for your trainer to publish an assessment.</p>
      )}
    </div>
  );
}

// Private dashboard SSR: render per request, never during the static build.
export const dynamic = 'force-dynamic';
