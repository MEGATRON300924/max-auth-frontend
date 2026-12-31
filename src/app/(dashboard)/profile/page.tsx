"use client";

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useRouter } from "next/navigation";
import { User, Languages, Clock, Camera, Loader2 } from "lucide-react";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { Card, CardContent } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { useAuth } from "@/lib/auth/useAuth";
import { useToast } from "@/lib/hooks/useToast";
import { profileApi } from "@/lib/api/profile";
import { authApi } from "@/lib/api/auth";
import { ApiError } from "@/lib/api/ApiError";
import { getInitials } from "@/lib/utils/formatters";
import { CountrySelect } from "@/components/profile/CountrySelect";
import { ProfileRing } from "@/components/subscription/PlanIdentity";

export default function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const router = useRouter();
  const router = useRouter();
  const { showToast } = useToast();
  const avatarInputRef = useRef<HTMLInputElement>(null);

  const [displayName, setDisplayName] = useState("");
  const [country, setCountry] = useState("");
  const [language, setLanguage] = useState("");
  const [timezone, setTimezone] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [showRegionChangeNotice, setShowRegionChangeNotice] = useState(false);
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [parentEmail, setParentEmail] = useState("");
  const [dateOfBirthConfirmed, setDateOfBirthConfirmed] = useState(false);
  const [dateOfBirthConfirmed, setDateOfBirthConfirmed] = useState(false);
  const [isSavingDateOfBirth, setIsSavingDateOfBirth] = useState(false);

  useEffect(() => {
    if (user) {
      // Initializes editable form fields once the user record arrives from context.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setDisplayName(user.displayName ?? "");
      setCountry(user.country ?? "");
      setLanguage(user.language ?? "");
      setTimezone(user.timezone ?? "");
      if (user.avatarUrl) {
        try {
          const key = "max-auth:account-avatars";
          const stored = JSON.parse(window.localStorage.getItem(key) || "{}") as Record<string, string>;
          window.localStorage.setItem(key, JSON.stringify({ ...stored, [user.email.toLowerCase()]: user.avatarUrl, [user.username.toLowerCase()]: user.avatarUrl }));
        } catch {}
      }
    }
  }, [user]);

  useEffect(() => {
    return () => {
      if (avatarPreview) URL.revokeObjectURL(avatarPreview);
    };
  }, [avatarPreview]);

  if (!user) return null;

  const handleAvatarSelection = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Allow selecting the same file again after an upload or validation error.
    event.target.value = "";
    if (!file) return;

    if (!["image/jpeg", "image/png", "image/webp", "image/avif"].includes(file.type)) {
      showToast({ title: "Unsupported image", description: "Choose a JPG, PNG, WebP or AVIF image.", variant: "error" });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showToast({ title: "Image is too large", description: "Your profile picture must be 5 MB or smaller.", variant: "error" });
      return;
    }

    const previewUrl = URL.createObjectURL(file);
    setAvatarPreview(previewUrl);
    setIsUploadingAvatar(true);
    try {
      const result = await profileApi.uploadAvatar(file);
      await refreshUser();
      try {
        const key = "max-auth:account-avatars";
        const stored = JSON.parse(window.localStorage.getItem(key) || "{}") as Record<string, string>;
        window.localStorage.setItem(key, JSON.stringify({ ...stored, [user.email.toLowerCase()]: result.avatarUrl, [user.username.toLowerCase()]: result.avatarUrl }));
      } catch {}
      setAvatarPreview(null);
      showToast({ title: "Profile picture updated", variant: "success" });
    } catch (err) {
      setAvatarPreview(null);
      showToast({
        title: "Couldn't update profile picture",
        description: err instanceof Error ? err.message : "Please try again.",
        variant: "error",
      });
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handleDateOfBirthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!dateOfBirth || !dateOfBirthConfirmed) return;
    setIsSavingDateOfBirth(true);
    try {
      const result = await authApi.setDateOfBirth({ dateOfBirth, ageConfirmed: true, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC", ...(parentEmail.trim() ? { parentEmail: parentEmail.trim() } : {}) });
      await refreshUser();
      setDateOfBirth("");
      setParentEmail("");
      setDateOfBirthConfirmed(false);
      showToast({ title: result.parentalApprovalRequired ? "Parent approval requested" : "Date of birth saved", description: result.parentalApprovalRequired ? "Your account is waiting for parent or guardian approval." : "MAX will now calculate your age automatically from your birthday.", variant: "success" });
      if (result.parentalApprovalRequired) router.push("/parental-approval/pending");
    } catch (err) {
      showToast({ title: "Could not save date of birth", description: err instanceof ApiError ? err.message : "Please try again.", variant: "error" });
    } finally {
      setIsSavingDateOfBirth(false);
    }
  };
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const result = await profileApi.update({
        displayName: displayName || undefined,
        country: country || undefined,
        language: language || undefined,
        timezone: timezone || undefined,
      });
      await refreshUser();
      if (result.regionChange?.changed) setShowRegionChangeNotice(true);
      showToast({ title: "Profile updated", variant: "success" });
    } catch (err) {
      showToast({
        title: "Couldn't save changes",
        description: err instanceof ApiError ? err.message : undefined,
        variant: "error",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const profilePicture = avatarPreview || user.avatarUrl || "/user.png";

  return (
    <div>
      {showRegionChangeNotice && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4" role="presentation">
          <section role="dialog" aria-modal="true" aria-labelledby="region-change-title" className="w-full max-w-md border border-glass-border bg-base p-6 shadow-2xl">
            <div className="mb-4 inline-flex items-center rounded-full border border-brand-500/30 bg-brand-500/10 px-3 py-1 text-xs font-semibold text-brand-500">Updated</div>
            <h2 id="region-change-title" className="text-lg font-semibold text-ink">Your country has been updated.</h2>
            <p className="mt-3 text-sm leading-6 text-ink-muted">Your country preference has been successfully changed. For this change to take effect across the MAX Ecosystem, you may need to stay in the same region for the next 6 months.</p>
            <div className="mt-6 flex justify-end">
              <Button onClick={() => setShowRegionChangeNotice(false)}>Got it</Button>
            </div>
          </section>
        </div>
      )}
      <PageHeader title="Profile" description="How you appear across every MAX product." />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardContent className="flex flex-col items-center py-8 text-center">
            <ProfileRing tier={user.subscriptionTier} size={104} className="relative">
              <img
                src={profilePicture}
                alt="Your profile picture"
                onError={(event) => {
                  if (event.currentTarget.src !== new URL("/user.png", window.location.origin).href) {
                    event.currentTarget.src = "/user.png";
                  }
                }}
                className="h-full w-full rounded-full object-cover shadow-lg"
                referrerPolicy="no-referrer"
              />
              {isUploadingAvatar && (
                <div className="absolute inset-0 flex items-center justify-center rounded-full bg-black/55 text-white">
                  <Loader2 className="h-6 w-6 animate-spin" />
                </div>
              )}
            </ProfileRing>
            <h3 className="mt-4 font-display text-base font-semibold text-ink">
              {user.displayName || user.username}
            </h3>
            <p className="text-sm text-ink-muted">@{user.username}</p>
            <p className="mt-1 text-xs text-ink-muted">{user.ageKnown ? "Current age: " + user.age + " · " + (user.ageGroup === "AGE_18_PLUS" ? "18+" : user.ageGroup === "AGE_16_17" ? "16–17" : "Under 16") : "Age information not yet added"}</p>
            <Badge variant={user.verificationStatus === "VERIFIED" ? "success" : "warning"} className="mt-3">
              {user.verificationStatus === "VERIFIED" ? "Email verified" : "Email unverified"}
            </Badge>

            <input
              ref={avatarInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              className="hidden"
              onChange={handleAvatarSelection}
              disabled={isUploadingAvatar}
            />
            <Button
              type="button"
              variant="secondary"
              className="mt-5"
              onClick={() => avatarInputRef.current?.click()}
              disabled={isUploadingAvatar}
            >
              {isUploadingAvatar ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Camera className="mr-2 h-4 w-4" />}
              {isUploadingAvatar ? "Uploading photo..." : "Change profile picture"}
            </Button>
            <p className="mt-2 text-xs text-ink-muted">JPG, PNG, WebP or AVIF · Up to 5 MB</p>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <Input
                label="Display name"
                icon={<User className="h-4 w-4" />}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
              <Input label="Email" value={user.email} disabled hint="Email changes aren't supported yet." />
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <CountrySelect value={country} onChange={setCountry} />
                <Input
                  label="Language"
                  icon={<Languages className="h-4 w-4" />}
                  placeholder="en"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                />
                <Input
                  label="Timezone"
                  icon={<Clock className="h-4 w-4" />}
                  placeholder="Africa/Lagos"
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                />
              </div>
              <div className="flex justify-end pt-2">
                <Button type="submit" isLoading={isSaving}>
                  Save changes
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
        {!user.ageKnown && (
          <Card className="lg:col-span-3">
            <CardContent>
              <div className="mb-4">
                <h2 className="text-base font-semibold text-ink">Add your date of birth</h2>
                <p className="mt-1 text-sm leading-6 text-ink-muted">MAX uses your date of birth to calculate your current age and apply the appropriate account protections. Your full date of birth is kept in MAX Auth and is not shown to connected MAX apps.</p>
              </div>
              <form onSubmit={handleDateOfBirthSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-3 sm:items-end">
                <div className="space-y-2">
                  <label htmlFor="accountDateOfBirth" className="block text-sm font-medium text-ink">Date of birth</label>
                  <input id="accountDateOfBirth" type="date" autoComplete="bday" max={new Date().toLocaleDateString("en-CA")} value={dateOfBirth} onChange={(event) => setDateOfBirth(event.target.value)} required className="h-11 w-full rounded-xl border border-glass-border bg-base px-3 text-sm text-ink outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20" />
                </div>
                <Input label="Parent or guardian email (if under 18)" type="email" value={parentEmail} onChange={(event) => setParentEmail(event.target.value)} placeholder="parent@example.com" />
                <Button type="submit" isLoading={isSavingDateOfBirth} disabled={!dateOfBirth || !dateOfBirthConfirmed}>Save date of birth</Button>
                <label className="flex items-start gap-2 text-sm text-ink-muted sm:col-span-3">
                  <input type="checkbox" checked={dateOfBirthConfirmed} onChange={(event) => setDateOfBirthConfirmed(event.target.checked)} className="mt-1" />
                  I confirm that the date of birth I entered is correct.
                </label>
              </form>
              <p className="mt-3 text-xs text-ink-muted">You can add this once. If the date is incorrect after saving, contact MAX Support for an audited correction.</p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
