"use client";

import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check, Copy, Loader2, LogOut, Shield, UserCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { StatusBadge } from "@/components/finance/StatusBadge";
import { useCurrentUser } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { authApi, LedgerFluxApiError, userApi } from "@/lib/api-client";
import { formatDateTime } from "@/lib/utils";

const profileSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters")
    .max(150, "Full name must be at most 150 characters"),
});

type ProfileValues = z.infer<typeof profileSchema>;

export default function ProfilePage() {
  const router = useRouter();
  const { user, loadingUser, refreshUser } = useCurrentUser();
  const [loggingOut, setLoggingOut] = useState(false);
  const [copiedId, setCopiedId] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: { fullName: "" },
  });

  useEffect(() => {
    if (user) {
      reset({ fullName: user.fullName });
    }
  }, [user, reset]);

  const onSubmit = async (values: ProfileValues) => {
    try {
      const updated = await userApi.updateProfile({
        fullName: values.fullName,
      });
      await refreshUser();
      reset({ fullName: updated.fullName });
      toast.success("Profile updated");
    } catch (err) {
      toast.error(
        err instanceof LedgerFluxApiError
          ? err.message
          : "Failed to update profile"
      );
    }
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await authApi.logout();
    } finally {
      router.push("/login");
      router.refresh();
    }
  };

  const copyUserId = async () => {
    if (!user?.userId) return;
    try {
      await navigator.clipboard.writeText(user.userId);
      setCopiedId(true);
      toast.success("User ID copied");
      setTimeout(() => setCopiedId(false), 1800);
    } catch {
      toast.error("Failed to copy User ID");
    }
  };

  const initials = user?.fullName
    ? user.fullName
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((n) => n[0]?.toUpperCase())
        .join("")
    : "LF";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Profile & Account"
        description="View your account identity and manage your display name."
      />

      {loadingUser ? (
        <div className="grid gap-6 lg:grid-cols-5">
          <Skeleton className="h-80 lg:col-span-3" />
          <Skeleton className="h-56 lg:col-span-2" />
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-5">
          <Card className="relative overflow-hidden lg:col-span-3">
            <div
              className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-emerald/80 via-emerald/40 to-transparent"
              aria-hidden="true"
            />
            <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0 pt-5">
              <div className="flex items-center gap-3.5 min-w-0">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-emerald/25 bg-emerald-soft text-base font-semibold text-emerald">
                  {initials}
                </span>
                <div className="min-w-0">
                  <CardTitle className="truncate text-base">
                    {user?.fullName ?? "Profile Information"}
                  </CardTitle>
                  <CardDescription className="truncate">
                    {user?.email ?? "Update your display name across LedgerFlux"}
                  </CardDescription>
                </div>
              </div>
              {user && <StatusBadge status={user.status} />}
            </CardHeader>
            <CardContent>
              <form
                onSubmit={handleSubmit(onSubmit)}
                className="space-y-5"
                noValidate
              >
                <FormField
                  id="fullName"
                  label="Full Name"
                  required
                  error={errors.fullName?.message}
                >
                  <Input
                    id="fullName"
                    type="text"
                    {...register("fullName")}
                  />
                </FormField>

                <FormField
                  id="email"
                  label="Email Address"
                  description="Email address is bound to your identity and cannot be changed."
                >
                  <Input
                    id="email"
                    type="email"
                    value={user?.email ?? ""}
                    disabled
                  />
                </FormField>

                <Button type="submit" disabled={isSubmitting || !isDirty}>
                  {isSubmitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <UserCheck className="h-4 w-4" />
                  )}
                  {isSubmitting ? "Saving..." : "Save Changes"}
                </Button>
              </form>
            </CardContent>
          </Card>

          <div className="space-y-4 lg:col-span-2">
            <Card>
              <CardHeader>
                <CardTitle>Account Metadata</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <div className="divide-y divide-border text-xs">
                  <div className="flex items-center justify-between gap-4 px-5 py-3">
                    <span className="text-secondary">User ID</span>
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-mono text-[11px] text-primary break-all text-right">
                        {user?.userId ?? "—"}
                      </span>
                      {user?.userId && (
                        <button
                          type="button"
                          onClick={copyUserId}
                          className="shrink-0 rounded p-0.5 text-secondary hover:bg-subtle hover:text-primary cursor-pointer"
                          aria-label="Copy User ID"
                        >
                          {copiedId ? (
                            <Check className="h-3.5 w-3.5 text-emerald" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-4 px-5 py-3">
                    <span className="text-secondary">Member Since</span>
                    <span className="font-medium text-primary">
                      {formatDateTime(user?.createdAt)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-4 px-5 py-3">
                    <span className="text-secondary">Last Updated</span>
                    <span className="font-medium text-primary">
                      {formatDateTime(user?.updatedAt)}
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Shield className="h-4 w-4 text-secondary" />
                  <CardTitle>Session</CardTitle>
                </div>
                <CardDescription>
                  Authentication is secured via an HttpOnly session cookie.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button
                  type="button"
                  variant="destructive"
                  className="w-full"
                  onClick={handleLogout}
                  disabled={loggingOut}
                >
                  <LogOut className="h-4 w-4" />
                  {loggingOut ? "Signing out..." : "Sign Out"}
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
