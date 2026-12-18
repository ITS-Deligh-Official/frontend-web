import { trainerService } from "@/services/trainer/trainer.service";
import { TrainerDashboardView } from "@/components/dashboard/trainer/TrainerViews";
export default async function Page() {
  return <TrainerDashboardView data={await trainerService.getDashboard()} />;
}

// Private dashboard SSR: render per request, never during the static build.
export const dynamic = 'force-dynamic';
