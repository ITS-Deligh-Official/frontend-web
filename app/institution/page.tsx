import { redirect } from "next/navigation";

export default function InstitutionHomePage() {
  redirect("/institution/dashboard");
}

export const dynamic = "force-dynamic";