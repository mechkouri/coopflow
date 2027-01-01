import { Leaf } from "lucide-react";

export function Logo({ compact }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <span className="flex size-8 items-center justify-center rounded-md bg-primary text-white"><Leaf className="size-4" /></span>
      {!compact && <span className="text-lg font-semibold tracking-tight" dir="ltr">CoopFlow</span>}
    </span>
  );
}
