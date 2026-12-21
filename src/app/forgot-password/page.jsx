"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Loader2, MailCheck } from "lucide-react";
import { forgotPasswordSchema } from "@/lib/validators";
import { apiRequest } from "@/services/apiClient";
import AuthShell from "@/components/layout/AuthShell";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export default function ForgotPasswordPage() {
  const [message, setMessage] = useState("");
  const [devResetUrl, setDevResetUrl] = useState("");

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  const onSubmit = async (values) => {
    try {
      const data = await apiRequest("/api/auth/forgot-password", {
        method: "POST",
        body: values,
      });
      setMessage(data.message || "Reset instructions sent.");
      if (data.devResetUrl) setDevResetUrl(data.devResetUrl);
      toast.success("Password reset request processed");
    } catch (err) {
      toast.error(err.message || "Failed to send reset link");
    }
  };

  return (
    <AuthShell
      title="Forgot password"
      subtitle="Enter your email and we will send you a password reset link"
      footer={
        <>
          Remembered it?{" "}
          <Link href="/login" className="font-semibold text-accent hover:underline">
            Back to Sign In
          </Link>
        </>
      }
    >
      {message ? (
        <div className="space-y-4 text-center py-2">
          <MailCheck className="h-12 w-12 text-accent mx-auto" />
          <p className="text-sm text-fg-primary">{message}</p>
          {devResetUrl && (
            <p className="text-xs text-fg-muted break-all rounded-xl border border-border bg-elevated p-3">
              Dev reset link:{" "}
              <a href={devResetUrl} className="text-accent underline">
                Open Reset Form
              </a>
            </p>
          )}
          <Link href="/login" className="block">
            <Button variant="outline" className="w-full">
              Return to Login
            </Button>
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="email" className="text-xs font-semibold text-fg-primary">
              Email Address
            </label>
            <Input
              id="email"
              type="email"
              placeholder="you@example.com"
              {...register("email")}
            />
            {errors.email && (
              <p className="text-xs text-danger">{errors.email.message}</p>
            )}
          </div>
          <Button type="submit" className="w-full" size="lg" disabled={isSubmitting}>
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Sending...
              </>
            ) : (
              "Send Reset Link"
            )}
          </Button>
        </form>
      )}
    </AuthShell>
  );
}
