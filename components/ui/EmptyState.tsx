import type { LucideIcon } from "lucide-react";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";

/** Friendly empty state with one clear action (SPEC S16). */
export default function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
  actionHref,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  actionHref?: string;
}) {
  return (
    <Card className="p-6 text-center">
      <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-sand text-ink">
        <Icon size={22} strokeWidth={1.9} aria-hidden="true" />
      </div>
      <h3 className="text-[17px] font-extrabold text-ink">{title}</h3>
      <p className="mx-auto mt-1 max-w-[300px] text-[14px] leading-snug text-muted">{description}</p>
      {actionLabel && (actionHref || onAction) && (
        <div className="mt-4">
          {actionHref ? (
            <Button href={actionHref} className="min-h-12 px-6 text-[15px]">
              {actionLabel}
            </Button>
          ) : (
            <Button onClick={onAction} className="min-h-12 px-6 text-[15px]">
              {actionLabel}
            </Button>
          )}
        </div>
      )}
    </Card>
  );
}
