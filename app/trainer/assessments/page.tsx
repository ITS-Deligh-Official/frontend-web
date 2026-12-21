import AuthoredAssignmentForm from "@/components/dashboard/trainer/AuthoredAssignmentForm";
import { trainerService } from "@/services/trainer/trainer.service";
import { TrainerAssessmentsView } from "@/components/dashboard/trainer/TrainerViews";
export default async function Page() {
  return (
    <div className="space-y-6"><AuthoredAssignmentForm/><TrainerAssessmentsView data={await trainerService.getAssessments()} /></div>
  );
}

// Private dashboard SSR: render per request, never during the static build.
export const dynamic = 'force-dynamic';
