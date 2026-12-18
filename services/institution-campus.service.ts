import { get, post } from "@/services/api";

export type InstitutionReview = {
  id: string;
  name: string;
  code: string;
  status: string;
  reviewStatus: "UNREVIEWED" | "APPROVED" | "REVOKED";
  reviewNote: string | null;
};
export type InstitutionMember = {
  studentId: string;
  studentName: string;
  email: string;
  status: "ACTIVE" | "REVOKED";
  acceptedAt: string;
};
export type StudentInstitution = { id: string; name: string; joinedAt: string };
export type ReservedBatch = {
  id: string;
  name: string;
  courseTitle: string;
  institutionName: string;
  audience: "SHARED" | "BOOK_FOR_INSTITUTION";
  totalSeats: number;
  reservedSeats: number;
  occupiedReservedSeats: number;
  enrolled: boolean;
};
export type RosterInvitation = { invitationId: string; token: string; expiresInDays: number };
export type EnrollmentResult = {
  batchId: string;
  enrolled: boolean;
  alreadyEnrolled: boolean;
  availableReservedSeats: number;
};

export const institutionCampusService = {
  adminOrganizations: () => get<InstitutionReview[]>("/v1/admin/campus/institutions"),
  reviewOrganization: (id: string, approve: boolean, reason: string) =>
    post<{ institutionId: string; status: string }>(`/v1/admin/campus/institutions/${encodeURIComponent(id)}/review`, { approve, reason }),
  roster: () => get<InstitutionMember[]>("/v1/institution/campus/roster"),
  invite: (email: string) => post<RosterInvitation>("/v1/institution/campus/invitations", { email }),
  revoke: (studentId: string) =>
    post<{ studentId: string; status: string }>(`/v1/institution/campus/roster/${encodeURIComponent(studentId)}/revoke`, {}),
  memberships: () => get<StudentInstitution[]>("/v1/student/campus/institutions"),
  accept: (token: string) => post<{ institutionId: string; status: string }>("/v1/student/campus/institutions/accept", { token }),
  batches: () => get<ReservedBatch[]>("/v1/student/campus/institutions/batches"),
  enroll: (batchId: string) =>
    post<EnrollmentResult>(`/v1/student/campus/institutions/batches/${encodeURIComponent(batchId)}/enroll`, {}),
};
