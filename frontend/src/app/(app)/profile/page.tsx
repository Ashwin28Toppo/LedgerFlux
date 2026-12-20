"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, LogOut } from "lucide-react";
import { z } from "zod";
import { toast } from "sonner";
import { useCurrentUser } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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

  if (loadingUser) {
    return <Skeleton className="h-80 max-w-xl" />;
  }

  return (
    <div className="max-w-xl space-y-6">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle>Profile Information</CardTitle>
            <CardDescription>
              Manage your account display name
            </CardDescription>
          </div>
          {user && (
            <Badge variant={user.status === "ACTIVE" ? "success" : "error"}>
              {user.status}
            </Badge>
          )}
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="fullName">Full Name</Label>
              <Input id="fullName" type="text" {...register("fullName")} />
              {errors.fullName && (
                <p className="text-xs text-[#dc2626]">
                  {errors.fullName.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="email">Email Address</Label>
              <Input
                id="email"
                type="email"
                value={user?.email ?? ""}
                disabled
              />
              <p className="text-[11px] text-secondary">
                Email address is read-only.
              </p>
            </div>

            <div className="divide-y divide-border rounded-md border border-border text-xs">
              <div className="flex items-center justify-between gap-4 px-3 py-2">
                <span className="text-secondary">User ID</span>
                <span className="font-mono text-[11px] text-primary break-all text-right">
                  {user?.userId ?? "—"}
                </span>
              </div>
              <div className="flex items-center justify-between gap-4 px-3 py-2">
                <span className="text-secondary">Member Since</span>
                <span className="text-primary">
                  {formatDateTime(user?.createdAt)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-4 px-3 py-2">
                <span className="text-secondary">Last Updated</span>
                <span className="text-primary">
                  {formatDateTime(user?.updatedAt)}
                </span>
              </div>
            </div>

            <Button type="submit" disabled={isSubmitting || !isDirty}>
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {isSubmitting ? "Saving..." : "Save Changes"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Session</CardTitle>
          <CardDescription>
            Sign out of your LedgerFlux session on this browser
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            type="button"
            variant="destructive"
            onClick={handleLogout}
            disabled={loggingOut}
          >
            <LogOut className="h-4 w-4" />
            {loggingOut ? "Signing out..." : "Logout"}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
