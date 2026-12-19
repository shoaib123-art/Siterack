import type { ReactNode } from "react";

export default function Card({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`rounded-[24px] bg-white shadow-[0_8px_22px_rgba(214,128,60,0.13)] ${className}`}>
      {children}
    </div>
  );
}
