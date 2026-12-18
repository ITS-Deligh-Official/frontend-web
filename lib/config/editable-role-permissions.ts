// Generated from RolePermissionManagementService.java.
// Frontend convenience policy only.
// Backend remains the authoritative authorization boundary.

export const EDITABLE_ROLE_PERMISSIONS: Readonly<
  Record<string, readonly string[]>
> = Object.freeze({
    "ADMIN":  [
                  "analytics:read",
                  "appeal:review",
                  "course:approve",
                  "dashboard:read",
                  "governance:batch:publish",
                  "governance:batch:review",
                  "governance:course:scope",
                  "governance:institution:review",
                  "governance:trainer:review",
                  "report:read"
              ],
    "INSTITUTION":  [
                        "assessment:read",
                        "batch:read",
                        "dashboard:read",
                        "institution:membership:manage",
                        "institution:placement:read",
                        "institution:program:manage",
                        "institution:program:read",
                        "institution:roster:read",
                        "institution:student:read",
                        "institution:trainer:read",
                        "report:read"
                    ],
    "TRAINER":  [
                    "assessment:read",
                    "batch:read",
                    "content:manage",
                    "course:manage",
                    "dashboard:read",
                    "trainer:announcement:manage",
                    "trainer:assessment:grade",
                    "trainer:assessment:manage",
                    "trainer:attendance:manage",
                    "trainer:batch:manage",
                    "trainer:course:read",
                    "trainer:feedback:manage",
                    "trainer:feedback:read",
                    "trainer:governance:application",
                    "trainer:governance:batch",
                    "trainer:profile:manage",
                    "trainer:report:read",
                    "trainer:session:manage",
                    "trainer:session:read",
                    "trainer:student:read"
                ],
    "STUDENT":  [
                    "assessment:read",
                    "dashboard:read",
                    "student:assessment:attempt",
                    "student:career:read",
                    "student:course:read",
                    "student:enrollment:manage",
                    "student:enrollment:read",
                    "student:institution:batch",
                    "student:institution:membership",
                    "student:notification:manage",
                    "student:profile:manage",
                    "student:schedule:read"
                ],
    "RECRUITER":  [
                      "dashboard:read",
                      "recruiter:job:manage",
                      "recruiter:job:read",
                      "recruiter:pipeline:manage",
                      "recruiter:pipeline:read",
                      "recruiter:report:read",
                      "recruiter:shortlist:manage",
                      "recruiter:shortlist:read",
                      "recruiter:talent:read"
                  ]
});