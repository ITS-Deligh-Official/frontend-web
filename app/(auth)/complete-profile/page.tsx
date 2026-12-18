"use client";

import { useRef, useState } from "react";
import { UserCog } from "lucide-react";
import { workspaceAccountService } from "@/services/workspace-account.service";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import AuthHeader from "@/components/auth/AuthHeader";

const WORKSPACES = [
  { role: "super_admin", href: "/super-admin" },
  { role: "admin", href: "/admin" },
  { role: "institution", href: "/institution" },
  { role: "trainer", href: "/trainer" },
  { role: "recruiter", href: "/recruiter" },
  { role: "student", href: "/student" },
] as const;

export default function CompleteProfilePage() {
  const [bio, setBio] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const busy = useRef(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();

    if (busy.current) return;

    busy.current = true;
    setIsSubmitting(true);
    setErrorMessage("");

    try {
      const user =
        await workspaceAccountService.completeProfile(bio.trim());

      const workspace = WORKSPACES.find(
        item => user.roles.includes(item.role),
      );

      if (!workspace) {
        throw new Error("No authorized workspace was returned.");
      }

      window.location.replace(workspace.href);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Unable to confirm profile completion.",
      );
    } finally {
      busy.current = false;
      setIsSubmitting(false);
    }
  }

  return (
    <>
      <AuthHeader
        title="Complete Your Profile"
        subtitle="Add a short biography to your Deligh Campus account."
      />

      <form onSubmit={handleSubmit} className="mt-8 space-y-5">
        <div>
          <Label htmlFor="bio">Short Bio (optional)</Label>
          <textarea
            id="bio"
            rows={4}
            maxLength={1000}
            disabled={isSubmitting}
            placeholder="Tell us a little about yourself"
            value={bio}
            onChange={event => setBio(event.target.value)}
            className="w-full rounded-lg border border-grey-20 px-3 py-2.5 text-sm text-primary"
          />
          <p className="mt-1 text-xs text-grey-60">
            {bio.length}/1000 characters
          </p>
        </div>

        <p className="text-xs leading-5 text-grey-60">
          Institution membership is managed through the
          authorized invitation and approval process.
        </p>

        {errorMessage && (
          <p role="alert" className="text-sm text-red-600">
            {errorMessage}
          </p>
        )}

        <Button
          type="submit"
          disabled={isSubmitting}
          className="w-full"
        >
          <UserCog className="h-4 w-4" />
          {isSubmitting ? "Saving..." : "Save & Continue"}
        </Button>
      </form>
    </>
  );
}