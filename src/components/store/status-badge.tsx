import { cn } from "@/lib/utils";

const TONES: Record<string, string> = {
  pending: "bg-warning/15 text-warning",
  initiated: "bg-warning/15 text-warning",
  open: "bg-warning/15 text-warning",
  investigating: "bg-warning/15 text-warning",
  medium: "bg-warning/15 text-warning",
  paid: "bg-success/15 text-success",
  completed: "bg-success/15 text-success",
  succeeded: "bg-success/15 text-success",
  delivered: "bg-success/15 text-success",
  resolved: "bg-success/15 text-success",
  success: "bg-success/15 text-success",
  failed: "bg-destructive/20 text-destructive",
  verification_failed: "bg-destructive/20 text-destructive",
  chargeback: "bg-destructive/20 text-destructive",
  high: "bg-destructive/20 text-destructive",
  critical: "bg-primary text-primary-foreground",
  urgent: "bg-primary text-primary-foreground",
};

export function StatusBadge({ value }: { value: string }) {
  return (
    <span className={cn("inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize", TONES[value] ?? "bg-muted text-muted-foreground")}>
      {value.replace(/[._]/g, " ")}
    </span>
  );
}
