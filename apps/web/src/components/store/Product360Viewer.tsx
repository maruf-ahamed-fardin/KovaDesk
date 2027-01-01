"use client";

import Image from "next/image";
import { RotateCw, ZoomIn, ZoomOut } from "lucide-react";
import { useRef, useState } from "react";

interface Product360ViewerProps {
  images: string[];
  alt: string;
  hasTurntable360: boolean;
  dragHint: string;
}

export function Product360Viewer({
  images,
  alt,
  hasTurntable360,
  dragHint,
}: Product360ViewerProps) {
  const safeImages = images.length > 0 ? images : ["/favicon.ico"];
  const [activeIndex, setActiveIndex] = useState(0);
  const [angleDeg, setAngleDeg] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const startXRef = useRef<number | null>(null);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!hasTurntable360) return;
    setIsDragging(true);
    startXRef.current = e.clientX;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!hasTurntable360 || !isDragging || startXRef.current === null) return;
    const dx = e.clientX - startXRef.current;
    if (Math.abs(dx) >= 8) {
      startXRef.current = e.clientX;
      setAngleDeg((prev) => {
        const next = (prev + Math.round(dx * 1.4) + 360) % 360;
        const frameIdx = Math.floor((next / 360) * safeImages.length) % safeImages.length;
        setActiveIndex(frameIdx);
        return next;
      });
    }
  };

  const handlePointerUp = () => {
    setIsDragging(false);
    startXRef.current = null;
  };

  const stepRotate = () => {
    setAngleDeg((prev) => {
      const next = (prev + 45) % 360;
      const frameIdx = Math.floor((next / 360) * safeImages.length) % safeImages.length;
      setActiveIndex(frameIdx);
      return next;
    });
  };

  const currentSrc = safeImages[activeIndex] ?? safeImages[0];

  return (
    <div className="space-y-3">
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className={`relative aspect-[4/3] overflow-hidden rounded-2xl border border-border bg-white select-none ${
          hasTurntable360 ? (isDragging ? "cursor-grabbing" : "cursor-grab") : "cursor-zoom-in"
        }`}
        onClick={() => {
          if (!hasTurntable360) setZoomed((z) => !z);
        }}
      >
        <Image
          src={currentSrc}
          alt={alt}
          fill
          priority
          sizes="(max-width: 1024px) 100vw, 55vw"
          className={`object-cover transition duration-300 ${
            zoomed ? "scale-125" : "scale-100"
          }`}
          style={
            hasTurntable360
              ? {
                  transform: `perspective(1100px) rotateY(${((angleDeg % 360) - 180) * 0.08}deg)`,
                }
              : undefined
          }
        />

        {hasTurntable360 ? (
          <div className="absolute inset-x-3 bottom-3 flex items-center justify-between rounded-xl bg-ink/85 px-3.5 py-2 text-[11px] font-medium text-white backdrop-blur">
            <span className="inline-flex items-center gap-1.5">
              <RotateCw className="h-3.5 w-3.5 text-indigo-300" />
              {dragHint}
            </span>
            <div className="flex items-center gap-2">
              <span className="font-mono text-indigo-200">{angleDeg}°</span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  stepRotate();
                }}
                className="rounded bg-white/15 px-2 py-0.5 text-[10px] font-semibold hover:bg-white/25"
              >
                +45°
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setZoomed((z) => !z);
            }}
            className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-lg bg-white/90 px-3 py-1.5 text-[11px] font-semibold text-ink shadow-xs backdrop-blur"
          >
            {zoomed ? <ZoomOut className="h-3.5 w-3.5" /> : <ZoomIn className="h-3.5 w-3.5" />}
            {zoomed ? "Reset" : "Zoom"}
          </button>
        )}
      </div>

      {/* Multi-angle studio thumbnails */}
      {safeImages.length > 1 && (
        <div className="flex gap-2.5 overflow-x-auto pb-1">
          {safeImages.map((src, idx) => (
            <button
              key={`${src}-${idx}`}
              type="button"
              onClick={() => {
                setActiveIndex(idx);
                setAngleDeg(Math.round((idx / safeImages.length) * 360));
              }}
              className={`relative h-16 w-20 shrink-0 overflow-hidden rounded-xl border transition ${
                idx === activeIndex ? "border-ink ring-2 ring-ink/20" : "border-border opacity-75 hover:opacity-100"
              }`}
            >
              <Image src={src} alt={`${alt} view ${idx + 1}`} fill sizes="80px" className="object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
