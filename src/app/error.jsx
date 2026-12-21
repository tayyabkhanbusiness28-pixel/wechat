"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function GlobalError({ error, reset }) {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") {
      console.error(error);
    }
  }, [error]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-canvas text-fg-primary p-6 text-center">
      <div className="max-w-md rounded-3xl border border-border bg-surface p-8 space-y-4 shadow-sm">
        <h2 className="text-xl font-bold">Something went wrong</h2>
        <p className="text-sm text-fg-muted">
          {error?.message || "An unexpected error occurred in ChatWave."}
        </p>
        <Button onClick={() => reset()}>Try Again</Button>
      </div>
    </div>
  );
}
