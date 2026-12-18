import { trainerService } from "@/services/trainer/trainer.service";
import { TrainerBatchDetailView } from "@/components/dashboard/trainer/TrainerViews";
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <TrainerBatchDetailView data={await trainerService.getBatch(id)} />;
}

// Private dashboard SSR: render per request, never during the static build.
export const dynamic = 'force-dynamic';
