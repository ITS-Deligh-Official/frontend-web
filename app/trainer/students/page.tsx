import { trainerService } from "@/services/trainer/trainer.service";
import { TrainerStudentsView } from "@/components/dashboard/trainer/TrainerViews";
export default async function Page() {
  return <TrainerStudentsView data={await trainerService.listStudents()} />;
}

// Private dashboard SSR: render per request, never during the static build.
export const dynamic = 'force-dynamic';
