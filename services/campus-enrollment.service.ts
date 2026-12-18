import { get, post } from "@/services/api";

export type GovernedBatch = {
  id: string;
  name: string;
  courseId: string;
  courseTitle: string;
  trainerName: string;
  startDate: string | null;
  endDate: string | null;
  audience: "OPEN_FOR_ALL" | "SHARED";
  totalSeats: number;
  reservedSeats: number;
  occupiedSeats: number;
  publicOccupiedSeats: number;
  reservedOccupiedSeats: number;
  enrolled: boolean;
};

export type BatchEnrollment = {
  batchId: string;
  enrolled: boolean;
  alreadyEnrolled: boolean;
  availablePublicSeats: number;
};

const base = "/v1/student/campus/batches";

export const campusEnrollmentService = {
  list: () => get<GovernedBatch[]>(base),
  enroll: (batchId: string) => post<BatchEnrollment>(`${base}/${encodeURIComponent(batchId)}/enroll`, {}),
};
