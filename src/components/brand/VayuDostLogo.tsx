"use client";

import React from "react";

interface VayuDostLogoProps {
  size?: number;
  variant?: "badge" | "bare";
  className?: string;
}

export function VayuDostLogo({
  size = 36,
  variant = "badge",
  className = "",
}: VayuDostLogoProps) {
  if (variant === "bare") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 40 40"
        fill="none"
        aria-hidden="true"
        className={className}
      >
        <path
          d="M31 9C20.5 9 13 15.5 13 25.5C13 27.8 13.6 29.8 14.5 31.4C16.4 27.8 20 24.2 24.8 21.6C21.4 24.8 19.2 27.9 18 31.8C19.5 32.1 21.1 32.2 22.8 32.2C30.3 32.2 34 26.4 34 17.8C34 13.9 32.9 10.9 31 9Z"
          fill="currentColor"
        />
        <path
          d="M7 17.5H18.5C20.2 17.5 21.5 16.2 21.5 14.5C21.5 12.8 20.2 11.5 18.5 11.5"
          stroke="currentColor"
          strokeOpacity="0.82"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <path
          d="M5.5 23.2H15"
          stroke="currentColor"
          strokeOpacity="0.92"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  return (
    <div
      style={{ width: size, height: size }}
      className={`inline-flex shrink-0 items-center justify-center rounded-2xl bg-[#287A55] text-white shadow-sm ${className}`}
      aria-hidden="true"
    >
      <svg
        width={Math.round(size * 0.66)}
        height={Math.round(size * 0.66)}
        viewBox="0 0 40 40"
        fill="none"
      >
        <path
          d="M31 9C20.5 9 13 15.5 13 25.5C13 27.8 13.6 29.8 14.5 31.4C16.4 27.8 20 24.2 24.8 21.6C21.4 24.8 19.2 27.9 18 31.8C19.5 32.1 21.1 32.2 22.8 32.2C30.3 32.2 34 26.4 34 17.8C34 13.9 32.9 10.9 31 9Z"
          fill="#E7F3EC"
        />
        <path
          d="M7 17.5H18.5C20.2 17.5 21.5 16.2 21.5 14.5C21.5 12.8 20.2 11.5 18.5 11.5"
          stroke="#A7DFC0"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <path
          d="M5.5 23.2H15"
          stroke="#FFFFFF"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}
