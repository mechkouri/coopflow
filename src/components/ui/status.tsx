import { cn } from "@/lib/utils/cn";

export type Tone = "neutral" | "success" | "warning" | "danger" | "info" | "accent";
const tones: Record<Tone, string> = {
  neutral: "bg-muted text-ink-soft",
  success: "bg-primary-soft text-primary-strong",
  warning: "bg-warning-soft text-[#78350f]",
  danger: "bg-danger-soft text-[#93000a]",
  info: "bg-info-soft text-[#113b4d]",
  accent: "bg-terracotta-soft text-terracotta-ink",
};
export const statusTone: Record<string, Tone> = {
  draft: "neutral", requested: "accent", confirmed: "success", in_production: "info", ready: "success", shipped: "info", delivered: "neutral", cancelled: "danger",
  planned: "neutral", in_progress: "info", quality_check: "warning", completed: "success",
  active: "success", archived: "neutral", new: "accent", reviewing: "info", converted: "success", rejected: "neutral", spam: "danger",
  healthy: "success", low: "warning", out: "danger",
  fresh: "success", expiring: "warning", expired: "danger",
};

export function Pill({ tone = "neutral", children, className }: { tone?: Tone; children: React.ReactNode; className?: string }) {
  return <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap", tones[tone], className)}>{children}</span>;
}
