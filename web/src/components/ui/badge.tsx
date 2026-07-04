import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-chip font-semibold whitespace-nowrap transition-colors",
  {
    variants: {
      variant: {
        default: "bg-surface-soft text-ink-muted",
        primary: "bg-primary-soft text-primary",
        success: "bg-success-soft text-success",
        warning: "bg-warning-soft text-[#9a5b00]",
        danger: "bg-danger-soft text-danger",
        ai: "bg-ai-soft text-ai",
      },
      size: {
        sm: "min-h-[24px] px-2 text-[11px]",
        md: "min-h-[28px] px-2.5 text-xs",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "md",
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, size, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant, size }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
