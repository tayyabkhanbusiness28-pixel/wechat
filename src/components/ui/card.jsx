import { cn } from "@/lib/utils";

export function Card({ className, ...props }) {
  return (
    <div
      className={cn("rounded-2xl border border-border bg-surface text-fg-primary shadow-sm", className)}
      {...props}
    />
  );
}

export function Badge({ className, variant = "default", ...props }) {
  const variants = {
    default: "bg-accent-soft text-accent",
    solid: "bg-accent text-white",
    outline: "border border-border text-fg-muted",
    danger: "bg-danger text-white",
    success: "bg-success text-white",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium",
        variants[variant] || variants.default,
        className
      )}
      {...props}
    />
  );
}

export function Skeleton({ className }) {
  return <div className={cn("animate-pulse rounded-xl bg-elevated", className)} />;
}
