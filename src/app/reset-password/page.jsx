"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Loader2, KeyRound } from "lucide-react";
import { resetPasswordSchema } from "@/lib/validators";
import { apiRequest } from "@/services/apiClient";
import AuthShell from "@/components/layout/AuthShell";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

function ResetPasswordForm() {
  const router = useRouter();
  const params = useSearchParams();
  const tokenFromUrl = params.get("token") || "";

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { token: tokenFromUrl, password: "" },
  });

  const onSubmit = async (values) => {
    try {
      await apiRequest("/api/auth/reset-password", {
        method: "POST",
        body: values,
      });
      toast.success("Password updated! Please sign in.");
      router.replace("/login");
    } catch (err) {
      toast.error(err.message || "Reset failed");
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="space-y-1.5">
        <label htmlFor="token" className="text-xs font-semibold text-fg-primary">
          Reset Token
        </label>
        <Input id="token" placeholder="Paste reset token" {...register("token")} />
        {errors.token && <p className="text-xs text-danger">{errors.token.message}</p>}
      </div>
      <div className="space-y-1.5">
        <label htmlFor="password" className="text-xs font-semibold text-fg-primary">
          New Password
        </label>
        <Input
          id="password"
          type="password"
          placeholder="Minimum 8 characters"
          {...register("password")}
        />
        {errors.password && (
          <p className="text-xs text-danger">{errors.password.message}</p>
        )}
      </div>
      <Button type="submit" className="w-full" size="lg" disabled={isSubmitting}>
        {isSubmitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" /> Updating...
          </>
        ) : (
          <>
            <KeyRound className="h-4 w-4" /> Update Password
          </>
        )}
      </Button>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthShell
      title="Set a new password"
      subtitle="Choose a strong password for your ChatWave account"
      footer={
        <Link href="/login" className="font-semibold text-accent hover:underline">
          Back to Sign In
        </Link>
      }
    >
      <Suspense fallback={<p className="text-sm text-fg-muted">Loading form...</p>}>
        <ResetPasswordForm />
      </Suspense>
    </AuthShell>
  );
}
