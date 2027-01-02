import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils/cn";

export const buttonStyles = cva(
  "inline-flex items-center justify-center gap-2 rounded-md text-sm font-medium transition-colors duration-100 disabled:pointer-events-none disabled:opacity-50 whitespace-nowrap",
  {
    variants: {
      variant: {
        primary: "bg-primary text-white hover:bg-primary-strong",
        outline: "border border-line bg-surface text-ink hover:bg-muted",
        ghost: "text-ink-soft hover:bg-muted hover:text-ink",
        danger: "border border-line bg-surface text-danger hover:bg-danger-soft",
      },
      size: { md: "h-10 px-4 max-md:h-11", sm: "h-8 px-3 text-[13px] max-md:h-10", icon: "size-9 max-md:size-11" },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export function Button({ className, variant, size, type = "button", ...props }: React.ComponentProps<"button"> & VariantProps<typeof buttonStyles>) {
  return <button type={type} className={cn(buttonStyles({ variant, size }), className)} {...props} />;
}
