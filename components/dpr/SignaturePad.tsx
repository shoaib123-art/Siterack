"use client";

import { useRef, useState } from "react";

export default function SignaturePad({
  disabled,
  onSignedChange,
}: {
  disabled?: boolean;
  onSignedChange?: (hasSignature: boolean, dataUrl?: string | null) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawing = useRef(false);
  const [hasInk, setHasInk] = useState(false);

  function getPoint(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function handlePointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    if (disabled) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    canvas.setPointerCapture(e.pointerId);
    drawing.current = true;
    const pt = getPoint(e);
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#2b2420";
  }

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current || disabled) return;
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const pt = getPoint(e);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    if (!hasInk) {
      setHasInk(true);
      onSignedChange?.(true);
    }
  }

  function handlePointerUp() {
    if (!drawing.current) return;
    drawing.current = false;
    const canvas = canvasRef.current;
    if (canvas && hasInk) {
      try {
        onSignedChange?.(true, canvas.toDataURL("image/png"));
      } catch {
        onSignedChange?.(true, null);
      }
    }
  }

  function clear() {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasInk(false);
    onSignedChange?.(false, null);
  }

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <span className="text-[14px] font-bold text-ink">Finger signature</span>
        {hasInk && !disabled && (
          <button
            type="button"
            onClick={clear}
            className="text-[13px] font-bold text-amber-dark underline"
          >
            Clear
          </button>
        )}
      </div>
      <div className="relative overflow-hidden rounded-2xl border-2 border-dashed border-grey bg-cream/60">
        <canvas
          ref={canvasRef}
          width={320}
          height={110}
          aria-label="Inspector signature pad"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="h-[110px] w-full touch-none"
        />
        {!hasInk && (
          <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-[13px] text-muted">
            Sign here with your finger
          </span>
        )}
      </div>
    </div>
  );
}
