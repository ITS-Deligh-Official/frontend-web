import { redirect } from "next/navigation";
import { ROUTES } from "@/lib/constants";
export default function TrainerHomePage() {
  redirect(ROUTES.trainerDashboard);
}

// Private dashboard SSR: render per request, never during the static build.
export const dynamic = 'force-dynamic';
