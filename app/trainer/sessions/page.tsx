import { redirect } from "next/navigation";
export default function Page() {
  redirect("/trainer/live-classes");
}

// Private dashboard SSR: render per request, never during the static build.
export const dynamic = 'force-dynamic';
