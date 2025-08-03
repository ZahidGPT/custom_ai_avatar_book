import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const magicButtonVariants = cva(
  "inline-flex items-center justify-center whitespace-nowrap rounded-2xl text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        magic: "btn-magic text-white hover:scale-105 transition-transform duration-300",
        sparkle: "btn-sparkle bg-accent text-accent-foreground hover:bg-accent/80 shadow-sparkle",
        fairy: "bg-gradient-fairy text-foreground hover:shadow-glow border border-border",
        hero: "bg-gradient-magic text-white hover:scale-110 transform transition-all duration-300 shadow-magic hover:shadow-glow",
      },
      size: {
        default: "h-12 px-6 py-3",
        sm: "h-9 rounded-xl px-3",
        lg: "h-14 rounded-3xl px-8",
        icon: "h-10 w-10",
        hero: "h-16 px-10 py-4 text-lg",
      },
    },
    defaultVariants: {
      variant: "magic",
      size: "default",
    },
  }
)

export interface MagicButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof magicButtonVariants> {
  asChild?: boolean
}

const MagicButton = React.forwardRef<HTMLButtonElement, MagicButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button"
    return (
      <Comp
        className={cn(magicButtonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    )
  }
)
MagicButton.displayName = "MagicButton"

export { MagicButton, magicButtonVariants }