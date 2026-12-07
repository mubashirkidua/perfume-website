"use client";

import Image from "next/image";
import { cn } from "../lib/cn";

export default function CrystalBottle({
  src,
  alt,
  className,
  glowClass = "bg-ocean-400/30",
  size = "medium",
  float = true,
  spin = "fast",
  imageClassName,
}: {
  src: string;
  alt: string;
  className?: string;
  glowClass?: string;
  size?: "small" | "medium" | "large";
  float?: boolean;
  spin?: "fast" | "slow" | "none";
  imageClassName?: string;
}) {
  return (
    <div className={cn("perspective-1200", className)}>
      <div
        className={cn(
          "preserve-3d relative flex items-center justify-center",
          float && "animate-float-slow"
        )}
      >
        <div
          aria-hidden="true"
          className={cn(
            "absolute left-1/2 top-1/2 h-[70%] w-[70%] -translate-x-1/2 -translate-y-1/2 rounded-full blur-[70px]",
            glowClass
          )}
        />
        <div
          aria-hidden="true"
          className="absolute left-1/2 top-1/2 h-[106%] w-[106%] -translate-x-1/2 -translate-y-1/2 rounded-3xl border border-gold-300/20"
        />
        <div
          className={cn(
            "preserve-3d",
            spin === "fast" && "animate-spin-y will-change-transform",
            spin === "slow" && "animate-spin-y-slow will-change-transform"
          )}
        >
          <Image
            src={src}
            alt={alt}
            width={520}
            height={680}
            draggable={false}
            className={cn(
              "relative z-10 aspect-[3/4] select-none rounded-2xl border border-gold-300/35 object-cover shadow-[0_14px_34px_rgba(2,11,22,0.88)]",
              !imageClassName && size === "small" && "w-32 sm:w-36",
              !imageClassName && size === "medium" && "w-48 sm:w-52 lg:w-60",
              !imageClassName && size === "large" && "w-60 sm:w-68 lg:w-76",
              imageClassName
            )}
          />
        </div>
      </div>
    </div>
  );
}
