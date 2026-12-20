"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { z } from "zod";
import { toast } from "sonner";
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
import { authApi, LedgerFluxApiError } from "@/lib/api-client";

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

type LoginValues = z.infer<typeof loginSchema>;

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const sessionExpired = searchParams.get("reason") === "session_expired";

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: LoginValues) => {
    setServerError(null);
    try {
      await authApi.login(values);
      toast.success("Signed in successfully");
      const redirectTo = searchParams.get("redirect") || "/dashboard";
      router.push(redirectTo);
      router.refresh();
    } catch (err) {
      const msg =
        err instanceof LedgerFluxApiError
          ? err.message
          : "Unable to sign in. Please try again.";
      setServerError(msg);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Sign in to LedgerFlux</CardTitle>
        <CardDescription>
          Enter your credentials to access your digital wallets
        </CardDescription>
      </CardHeader>
      <CardContent>
        {sessionExpired && !serverError && (
          <div className="mb-4 rounded-md border border-[#d97706]/30 bg-[#fef3c7]/60 px-3 py-2 text-xs text-[#92400e] dark:bg-[#d97706]/10 dark:text-[#fbbf24]">
            Your session has expired. Please sign in again.
          </div>
        )}

        {serverError && (
          <div className="mb-4 rounded-md border border-[#dc2626]/30 bg-[#fee2e2]/60 px-3 py-2 text-xs text-[#b91c1c] dark:bg-[#dc2626]/10 dark:text-[#f87171]">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="name@company.com"
              {...register("email")}
            />
            {errors.email && (
              <p className="text-xs text-[#dc2626]">{errors.email.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="password">Password</Label>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                className="pr-9"
                {...register("password")}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-secondary hover:text-primary cursor-pointer"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
            {errors.password && (
              <p className="text-xs text-[#dc2626]">{errors.password.message}</p>
            )}
          </div>

          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {isSubmitting ? "Signing in..." : "Sign in"}
          </Button>
        </form>

        <p className="mt-4 text-center text-xs text-secondary">
          Don&apos;t have an account?{" "}
          <Link href="/register" className="font-medium text-emerald hover:underline">
            Create an account
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <Card>
          <CardContent className="p-6 text-center text-xs text-secondary">
            Loading...
          </CardContent>
        </Card>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
