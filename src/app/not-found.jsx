import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-canvas text-fg-primary p-6 text-center">
      <div className="h-14 w-14 rounded-2xl bg-accent text-white flex items-center justify-center font-bold text-xl mb-4">
        CW
      </div>
      <h1 className="text-4xl font-bold tracking-tight">404</h1>
      <p className="mt-2 text-sm text-fg-muted max-w-sm">
        This ChatWave page could not be found. It may have been moved or does not exist.
      </p>
      <div className="mt-6 flex items-center gap-3">
        <Link
          href="/dashboard"
          className="rounded-xl bg-accent px-5 py-2.5 text-sm font-medium text-white hover:bg-accent-hover transition-colors"
        >
          Go to Dashboard
        </Link>
        <Link
          href="/login"
          className="rounded-xl border border-border bg-surface px-5 py-2.5 text-sm font-medium text-fg-primary hover:bg-elevated transition-colors"
        >
          Sign In
        </Link>
      </div>
    </div>
  );
}
