import { get, post } from "@/services/api";

export type TrainerApplication = {
  id: string;
  subjectCode: string;
  level: number;
  trainerId?: string;
  trainerName?: string;
  qualificationSummary?: string;
  demoVideoUrls?: string[];
  documentUrls?: string[];
  status?: string;
  reviewNote?: string;
};
export type BatchRequest = {
  id: string;
  trainerId?: string;
  trainerName?: string;
  courseId: string;
  subjectCode: string;
  level: number;
  title: string;
  status: string;
  audience?: string;
  startDate?: string;
  endDate?: string;
  totalSeats?: number;
  creationClosesAt?: string;
  canFulfill?: boolean;
  fulfilledBatchId?: string;
};
export type GovernedDraft = { id: string; name: string; trainerName: string; audience: string; capacity: number };

const tr = "/v1/trainer/governance";
const ad = "/v1/admin/governance";

export const governanceService = {
  trainerApplications: () => get<TrainerApplication[]>(`${tr}/applications`),
  submitTrainerApplication: (payload: {
    subjectCode: string; level: number; qualificationSummary: string;
    demoVideoUrls: string[]; documentUrls: string[];
  }) => post<TrainerApplication>(`${tr}/applications`, payload),
  eligibleCourses: () => get<{id:string;title:string;subjectCode:string;level:number}[]>(`${tr}/eligible-courses`),
  batchRequests: () => get<BatchRequest[]>(`${tr}/batch-requests`),
  submitBatchRequest: (payload: {
    courseId: string; subjectCode: string; level: number; title: string;
    note: string; startDate: string; endDate: string;
  }) => post<BatchRequest>(`${tr}/batch-requests`, payload),
  fulfillBatch: (id: string) => post<{ id: string; status: string }>(
    `${tr}/batch-requests/${encodeURIComponent(id)}/fulfill`, {},
  ),
  pendingTrainerApplications: () => get<TrainerApplication[]>(`${ad}/trainer-applications`),
  reviewTrainerApplication: (id: string, approve: boolean, reason: string, validDays = 365) =>
    post(`${ad}/trainer-applications/${encodeURIComponent(id)}/decision`, { approve, reason, validDays }),
  pendingBatchRequests: () => get<BatchRequest[]>(`${ad}/batch-requests`),
  reviewBatchRequest: (id: string, payload: {
    approve: boolean; reason: string; audience?: string; institutionId?: string | null;
    totalSeats?: number; reservedSeats?: number; purchasedSeats?: number;
    institutionCapacityExceptionApproved?: boolean;
    creationOpensAt?: string; creationClosesAt?: string;
  }) => post(`${ad}/batch-requests/${encodeURIComponent(id)}/decision`, payload),
  courseScopeCandidates: () => get<{ id: string; title: string; trainerName: string }[]>(`${ad}/course-scope-candidates`),
  bindCourseScope: (courseId: string, subjectCode: string, level: number) =>
    post(`${ad}/course-scopes`, { courseId, subjectCode, level }),
  activeInstitutions: () => get<{ id: string; name: string }[]>(`${ad}/institutions`),
  pendingDrafts: () => get<GovernedDraft[]>(`${ad}/batches/drafts`),
  publishBatch: (id: string) => post(`${ad}/batches/${encodeURIComponent(id)}/publish`, {}),
};
