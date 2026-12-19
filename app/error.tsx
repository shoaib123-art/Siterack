"use client";

import { AlertTriangle } from "lucide-react";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";

/** Plain-language error screen (SPEC S16). */
export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <Card className="mx-auto my-8 max-w-[420px] p-6 text-center">
      <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-st-critical text-ink">
        <AlertTriangle size={22} aria-hidden="true" />
      </div>
      <h1 className="text-[20px] font-extrabold text-ink">Something went wrong</h1>
      <p className="mt-1.5 text-[14px] text-muted">
        We couldn’t open this screen right now. Your saved work is safe — please try again.
      </p>
      <Button onClick={() => reset()} className="mt-5 w-full">
        Try again
      </Button>
    </Card>
  );
}
