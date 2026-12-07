"use client";

import { useEffect, useRef } from "react";
import { createOceanScene, type OceanIntensity } from "@/lib/ocean-scene";

export default function OceanBackground({
  intensity = "full",
}: {
  intensity?: OceanIntensity;
}) {
  const mountRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const handle = createOceanScene(container, intensity);
    return () => {
      handle?.dispose();
    };
  }, [intensity]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#020b16]"
      style={{
        backgroundImage:
          "radial-gradient(ellipse 80% 55% at 50% 0%, rgba(15, 76, 117, 0.38) 0%, rgba(4, 18, 34, 0.92) 52%, #020810 100%)",
      }}
    >
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      {/* Balanced readability scrim so text stays crystal clear while 3D ocean motion shines */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 80% 72% at 50% 45%, rgba(2, 10, 20, 0.28) 0%, rgba(2, 10, 20, 0.38) 70%, rgba(1, 6, 13, 0.56) 100%)",
        }}
      />
    </div>
  );
}
