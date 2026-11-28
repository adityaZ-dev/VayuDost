"use client";

import React, { useEffect, useRef, useState } from "react";
import { animate, useReducedMotion } from "framer-motion";

export function AnimatedNumber({ value }: { value: number | null }) {
  const prefersReducedMotion = useReducedMotion();
  const [display, setDisplay] = useState<number | null>(value);
  const currentRef = useRef<number | null>(value);

  useEffect(() => {
    if (value === null) {
      currentRef.current = null;
      setDisplay(null);
      return;
    }

    const startFrom = currentRef.current;
    if (prefersReducedMotion || startFrom === null) {
      currentRef.current = value;
      setDisplay(value);
      return;
    }

    const controls = animate(startFrom, value, {
      duration: 0.55,
      ease: "easeOut",
      onUpdate: (latest) => {
        const rounded = Math.round(latest);
        currentRef.current = rounded;
        setDisplay(rounded);
      },
    });
    return () => controls.stop();
  }, [value, prefersReducedMotion]);

  return <>{display !== null ? display : "—"}</>;
}
