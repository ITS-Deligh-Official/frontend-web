import AssessmentRunner from "@/components/dashboard/student/AssessmentRunner";
import { notFound } from "next/navigation";
import { Card } from "@/components/ui/card";
import { studentAssessmentService } from "@/services/student/assessment.service";
export default async function AssessmentDetailPage({params}:{params:Promise<{id:string}>}){
  const {id}=await params;
  const assessment=await studentAssessmentService.getAssessmentDetail(id);
  if(!assessment)notFound();
  return <div className="space-y-6">
    <h1 className="font-display text-2xl font-bold text-primary">{assessment.title}</h1>
    <Card className="p-5">
      <h2 className="font-semibold text-primary">Assignment overview</h2>
      <p className="mt-2 text-sm">{assessment.questions?.length??0} trainer-authored questions</p>
      <p className="mt-2 text-sm">Responses are saved only after successful submission.</p>
    </Card>
    <AssessmentRunner assessment={assessment}/>
  </div>;
}
export const dynamic="force-dynamic";
