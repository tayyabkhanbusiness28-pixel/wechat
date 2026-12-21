"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Loader2, UserPlus, CheckCircle2 } from "lucide-react";
import { registerSchema } from "@/lib/validators";
import { apiRequest } from "@/services/apiClient";
import { useAuthStore } from "@/store/useAuthStore";
import AuthShell from "@/components/layout/AuthShell";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export default function RegisterPage() {
  const router = useRouter();
  const setUser = useAuthStore((s) => s.setUser);
  const [verifyUrl, setVerifyUrl] = useState("");

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: "", username: "", email: "", password: "" },
  });

  const onSubmit = async (values) => {
    try {
      const data = await apiRequest("/api/auth/register", {
        method: "POST",
        body: values,
      });
      setUser(data.user);
      if (data.devVerifyUrl) {
        setVerifyUrl(data.devVerifyUrl);
        toast.success("Account created! You can verify your email using the link shown.");
      } else {
        toast.success("Account created! Check your email to verify.");
        router.replace("/dashboard");
      }
    } catch (err) {
      toast.error(err.message || "Registration failed");
    }
  };

  return (
    <AuthShell
      title="Create your account"
      subtitle="Join ChatWave for instant messaging, groups, and HD calls"
      footer={
        <>
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-accent hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      {verifyUrl ? (
        <div className="space-y-4 text-center py-2">
          <CheckCircle2 className="h-12 w-12 text-success mx-auto" />
          <p className="text-sm text-fg-primary font-medium">
            Your ChatWave account has been created!
          </p>
          <p className="text-xs text-fg-muted break-all rounded-xl border border-border bg-elevated p-3">
            SMTP is not configured, so use this verification link:{" "}
            <a href={verifyUrl} className="text-accent underline">
              Verify Email
            </a>
          </p>
          <Button className="w-full" onClick={() => router.replace("/dashboard")}>
            Continue to Dashboard
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="name" className="text-xs font-semibold text-fg-primary">
              Full Name
            </label>
            <Input id="name" placeholder="Alex Morgan" {...register("name")} />
            {errors.name && <p className="text-xs text-danger">{errors.name.message}</p>}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="username" className="text-xs font-semibold text-fg-primary">
              Username
            </label>
            <Input id="username" placeholder="alex_morgan" {...register("username")} />
            {errors.username && (
              <p className="text-xs text-danger">{errors.username.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="email" className="text-xs font-semibold text-fg-primary">
              Email Address
            </label>
            <Input
              id="email"
              type="email"
              placeholder="alex@example.com"
              autoComplete="email"
              {...register("email")}
            />
            {errors.email && <p className="text-xs text-danger">{errors.email.message}</p>}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="password" className="text-xs font-semibold text-fg-primary">
              Password
            </label>
            <Input
              id="password"
              type="password"
              placeholder="Minimum 8 characters"
              autoComplete="new-password"
              {...register("password")}
            />
            {errors.password && (
              <p className="text-xs text-danger">{errors.password.message}</p>
            )}
          </div>

          <Button type="submit" className="w-full" size="lg" disabled={isSubmitting}>
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Creating account...
              </>
            ) : (
              <>
                <UserPlus className="h-4 w-4" /> Create Account
              </>
            )}
          </Button>
        </form>
      )}
    </AuthShell>
  );
}
