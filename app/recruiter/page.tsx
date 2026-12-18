import { redirect } from "next/navigation";

export default function RecruiterHomePage() {
  redirect("/recruiter/dashboard");
}

export const dynamic = "force-dynamic";