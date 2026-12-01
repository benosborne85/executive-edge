"use client";

import { useRouter } from "next/navigation";
import { loadProfile, saveProfile } from "@/lib/prefs";
import { PageHeader } from "@/components/ui";
import { ProfileForm } from "@/components/ProfileForm";

export default function OnboardingPage() {
  const router = useRouter();
  return (
    <div>
      <PageHeader title="Your context" subtitle="Optional. Helps choose scenarios and priorities. About two minutes." />
      <ProfileForm submitLabel="Save and go to Today" onSaved={() => router.push("/")} />
      <button
        type="button"
        className="mt-4 text-sm text-muted underline underline-offset-2"
        onClick={() => {
          const p = loadProfile();
          saveProfile({ ...p, onboardedAt: new Date().toISOString() });
          router.push("/");
        }}
      >
        Skip for now
      </button>
    </div>
  );
}
