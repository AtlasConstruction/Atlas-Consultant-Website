import Link from "next/link";
import { cn } from "@/lib/utils";

type ButtonProps = {
  href?: string;
  children: React.ReactNode;
  variant?: "primary" | "secondary" | "ghost";
  className?: string;
  type?: "button" | "submit" | "reset";
  onClick?: React.MouseEventHandler<HTMLButtonElement>;
  disabled?: boolean;
};

export function Button({ href, children, variant = "primary", className, type = "button", onClick, disabled }: ButtonProps) {
  const classes = cn(
    "inline-flex min-h-11 items-center justify-center rounded-md px-5 py-3 text-sm font-semibold transition focus:outline-none focus:ring-2 focus:ring-gold-700 focus:ring-offset-2",
    variant === "primary" && "bg-gold-500 text-white hover:bg-gold-700",
    variant === "secondary" && "bg-navy-900 text-white hover:bg-gold-700",
    variant === "ghost" && "border border-navy-200 bg-white text-navy-900 hover:border-gold-700 hover:text-gold-700",
    className
  );

  if (href) {
    return (
      <Link href={href} className={classes}>
        {children}
      </Link>
    );
  }

  return (
    <button type={type} className={classes} onClick={onClick} disabled={disabled}>
      {children}
    </button>
  );
}
