"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, XCircle, Loader2 } from "lucide-react";
import { apiRequest } from "@/services/apiClient";
import AuthShell from "@/components/layout/AuthShell";
import { Button } from "@/components/ui/button";

function VerifyEmailContent() {
  const params = useSearchParams();
  const token = params.get("token") || "";
  const [state, setState] = useState(token ? "loading" : "error");
  const [message, setMessage] = useState(token ? "Verifying your email..." : "Missing verification token.");

  useEffect(() => {
    if (!token) return;
    apiRequest("/api/auth/verify-email", {
      method: "POST",
      body: { token },
    })
      .then((res) => {
        setState("success");
        setMessage(res.message || "Email verified successfully!");
      })
      .catch((err) => {
        setState("error");
        setMessage(err.message || "Verification link is invalid or expired.");
      });
  }, [token]);

  return (
    <div className="space-y-4 text-center py-4">
      {state === "loading" && <Loader2 className="h-12 w-12 text-accent animate-spin mx-auto" />}
      {state === "success" && <CheckCircle2 className="h-12 w-12 text-success mx-auto" />}
      {state === "error" && <XCircle className="h-12 w-12 text-danger mx-auto" />}
      <p className="text-sm font-medium text-fg-primary">{message}</p>
      <Link href="/dashboard" className="block">
        <Button className="w-full">Go to ChatWave</Button>
      </Link>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <AuthShell title="Email Verification" subtitle="Confirming your ChatWave email address">
      <Suspense fallback={<p className="text-sm text-fg-muted">Checking link...</p>}>
        <VerifyEmailContent />
      </Suspense>
    </AuthShell>
  );
}
