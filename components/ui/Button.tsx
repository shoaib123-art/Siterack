import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";

const VARIANT = {
  primary: "bg-orange-grad text-ink shadow-[0_10px_22px_rgba(238,138,34,0.35)]",
  dark: "bg-ink text-white",
  soft: "bg-sand text-ink",
  white: "bg-white text-ink",
} as const;

const BASE =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 text-[17px] font-bold";

type Props = {
  variant?: keyof typeof VARIANT;
  href?: string;
  className?: string;
  children: ReactNode;
} & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className" | "children">;

/** Always at least 48 px tall. Pass `href` to render a link instead of a button. */
export default function Button({ variant = "primary", href, className = "", children, ...rest }: Props) {
  const cls = `${BASE} ${VARIANT[variant]} ${className}`;
  if (href) {
    return (
      <Link href={href} className={cls}>
        {children}
      </Link>
    );
  }
  return (
    <button type="button" className={cls} {...rest}>
      {children}
    </button>
  );
}
