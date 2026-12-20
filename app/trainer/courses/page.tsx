import TrainerCourseProposal from "@/components/dashboard/trainer/TrainerCourseProposal";
import { trainerService } from "@/services/trainer/trainer.service";
import { TrainerCoursesView } from "@/components/dashboard/trainer/TrainerViews";
export default async function Page() {
  const data = await trainerService.listCourses();
  return <div className="space-y-6"><TrainerCourseProposal/><TrainerCoursesView items={data.items} /></div>;
}

// Private dashboard SSR: render per request, never during the static build.
export const dynamic = 'force-dynamic';
