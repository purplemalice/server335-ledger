"use client";

import React, { useId } from "react";

export function CuteLighthouse({ className = "w-11 h-11" }: { className?: string }) {
  const uid = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`lhBeamLeft-${uid}`} x1="24" y1="18" x2="2" y2="18" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fef08a" stopOpacity="0.6" />
          <stop offset="100%" stopColor="#fef08a" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`lhBeamRight-${uid}`} x1="40" y1="18" x2="62" y2="18" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fef08a" stopOpacity="0.6" />
          <stop offset="100%" stopColor="#fef08a" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`lhTower-${uid}`} x1="24" y1="24" x2="40" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#cbd5e1" />
        </linearGradient>
      </defs>
      <polygon points="24,18 2,9 2,27" fill={`url(#lhBeamLeft-${uid})`} />
      <polygon points="40,18 62,9 62,27" fill={`url(#lhBeamRight-${uid})`} />
      <ellipse cx="32" cy="58" rx="22" ry="4" fill="#4a1f3f" />
      <path d="M24 56L26 24H38L40 56H24Z" fill={`url(#lhTower-${uid})`} />
      <polygon points="25.3,34 38.7,34 39.2,42 24.8,42" fill="#e11d48" />
      <polygon points="24.5,48 39.5,48 40,56 24,56" fill="#e11d48" />
      <rect x="23" y="23" width="18" height="2.5" rx="1" fill="#94a3b8" />
      <rect x="25" y="14" width="14" height="9" rx="1.5" fill="#fef08a" stroke="#ffffff" strokeWidth="1.2" />
      <path d="M22 14L32 5L42 14H22Z" fill="#be123c" />
      <circle cx="32" cy="4" r="2" fill="#fde047" />
      <path d="M29.5 56V51C29.5 49.6 30.6 48.5 32 48.5C33.4 48.5 34.5 49.6 34.5 51V56H29.5Z" fill="#220d1c" />
    </svg>
  );
}

export function PlagueDoctorMask({ className = "w-14 h-14" }: { className?: string }) {
  const uid = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
      <defs>
        <radialGradient id={`pigFace-${uid}`} cx="36" cy="34" r="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fbcfe8" />
          <stop offset="65%" stopColor="#f472b6" />
          <stop offset="100%" stopColor="#db2777" />
        </radialGradient>
        <linearGradient id={`pigEar-${uid}`} x1="18" y1="12" x2="32" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#f9a8d4" />
          <stop offset="100%" stopColor="#be185d" />
        </linearGradient>
        <radialGradient id={`pigSnout-${uid}`} cx="40" cy="47" r="14" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fce7f3" />
          <stop offset="70%" stopColor="#f9a8d4" />
          <stop offset="100%" stopColor="#ec4899" />
        </radialGradient>
      </defs>

      {/* Floppy Cute Pig Ears */}
      <path
        d="M23 26C15 18 11 22 14 31C16 36 21 36 25 32Z"
        fill={`url(#pigEar-${uid})`}
        stroke="#831843"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M57 26C65 18 69 22 66 31C64 36 59 36 55 32Z"
        fill={`url(#pigEar-${uid})`}
        stroke="#831843"
        strokeWidth="2"
        strokeLinejoin="round"
      />

      {/* Chubby Round Pig Head */}
      <circle
        cx="40"
        cy="43"
        r="24"
        fill={`url(#pigFace-${uid})`}
        stroke="#831843"
        strokeWidth="2.2"
      />

      {/* Rosy Cheeks */}
      <ellipse cx="23" cy="46" rx="4.5" ry="2.8" fill="#fb7185" opacity="0.55" />
      <ellipse cx="57" cy="46" rx="4.5" ry="2.8" fill="#fb7185" opacity="0.55" />

      {/* Left Eye + Dramatic Cartoony Lashes */}
      <path
        d="M24 34L20.5 31M26.5 32.5L24.5 29M29.5 32L29 28.5"
        stroke="#180713"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      <circle cx="28" cy="36.5" r="4.2" fill="#180713" />
      <circle cx="26.7" cy="35.1" r="1.5" fill="#ffffff" />
      <circle cx="29.3" cy="37.8" r="0.7" fill="#ffffff" />

      {/* Right Eye + Dramatic Cartoony Lashes */}
      <path
        d="M56 34L59.5 31M53.5 32.5L55.5 29M50.5 32L51 28.5"
        stroke="#180713"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      <circle cx="52" cy="36.5" r="4.2" fill="#180713" />
      <circle cx="50.7" cy="35.1" r="1.5" fill="#ffffff" />
      <circle cx="53.3" cy="37.8" r="0.7" fill="#ffffff" />

      {/* Big Oval Pig Snout */}
      <ellipse
        cx="40"
        cy="48.5"
        rx="11"
        ry="7.8"
        fill={`url(#pigSnout-${uid})`}
        stroke="#9d174d"
        strokeWidth="1.8"
      />
      {/* Nostrils */}
      <ellipse cx="36.3" cy="48.5" rx="2.1" ry="3.1" fill="#831843" />
      <ellipse cx="43.7" cy="48.5" rx="2.1" ry="3.1" fill="#831843" />

      {/* Cute Happy Smile */}
      <path
        d="M35.5 58.5C37.5 60.8 42.5 60.8 44.5 58.5"
        stroke="#831843"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function PlagueDoctorDuo({ className = "w-28 h-14" }: { className?: string }) {
  const uid = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 140 72" fill="none" className={className} aria-hidden="true">
      <defs>
        <radialGradient id={`pigDuoFace-${uid}`} cx="36" cy="34" r="26" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fbcfe8" />
          <stop offset="65%" stopColor="#f472b6" />
          <stop offset="100%" stopColor="#db2777" />
        </radialGradient>
      </defs>

      {/* Left Cute Piggy */}
      <g transform="translate(8, 2)">
        <path d="M18 22C11 15 8 19 11 26C13 30 17 30 20 27Z" fill="#ec4899" stroke="#831843" strokeWidth="1.8" />
        <path d="M46 22C53 15 56 19 53 26C51 30 47 30 44 27Z" fill="#ec4899" stroke="#831843" strokeWidth="1.8" />
        <circle cx="32" cy="37" r="20" fill={`url(#pigDuoFace-${uid})`} stroke="#831843" strokeWidth="2" />
        <ellipse cx="18" cy="39" rx="3.5" ry="2.2" fill="#fb7185" opacity="0.6" />
        <ellipse cx="46" cy="39" rx="3.5" ry="2.2" fill="#fb7185" opacity="0.6" />
        {/* Lashes & Eyes */}
        <path d="M19 29.5L16.5 27M21.5 28.5L20 25.5" stroke="#180713" strokeWidth="1.7" strokeLinecap="round" />
        <circle cx="22.5" cy="31.5" r="3.4" fill="#180713" />
        <circle cx="21.5" cy="30.5" r="1.2" fill="#ffffff" />
        <path d="M45 29.5L47.5 27M42.5 28.5L44 25.5" stroke="#180713" strokeWidth="1.7" strokeLinecap="round" />
        <circle cx="41.5" cy="31.5" r="3.4" fill="#180713" />
        <circle cx="40.5" cy="30.5" r="1.2" fill="#ffffff" />
        {/* Snout & Smile */}
        <ellipse cx="32" cy="41.5" rx="9" ry="6.2" fill="#fce7f3" stroke="#9d174d" strokeWidth="1.6" />
        <ellipse cx="29" cy="41.5" rx="1.7" ry="2.5" fill="#831843" />
        <ellipse cx="35" cy="41.5" rx="1.7" ry="2.5" fill="#831843" />
        <path d="M28.5 50C30.2 51.8 33.8 51.8 35.5 50" stroke="#831843" strokeWidth="1.7" strokeLinecap="round" />
      </g>

      {/* Center Little Heart */}
      <path
        d="M70 43C70 43 63 38 63 33.5C63 31 65 29.5 67 29.5C68.5 29.5 69.5 30.5 70 31.5C70.5 30.5 71.5 29.5 73 29.5C75 29.5 77 31 77 33.5C77 38 70 43 70 43Z"
        fill="#f9a8d4"
        stroke="#831843"
        strokeWidth="1.4"
      />

      {/* Right Cute Piggy */}
      <g transform="translate(68, 2)">
        <path d="M18 22C11 15 8 19 11 26C13 30 17 30 20 27Z" fill="#ec4899" stroke="#831843" strokeWidth="1.8" />
        <path d="M46 22C53 15 56 19 53 26C51 30 47 30 44 27Z" fill="#ec4899" stroke="#831843" strokeWidth="1.8" />
        <circle cx="32" cy="37" r="20" fill={`url(#pigDuoFace-${uid})`} stroke="#831843" strokeWidth="2" />
        <ellipse cx="18" cy="39" rx="3.5" ry="2.2" fill="#fb7185" opacity="0.6" />
        <ellipse cx="46" cy="39" rx="3.5" ry="2.2" fill="#fb7185" opacity="0.6" />
        {/* Lashes & Eyes */}
        <path d="M19 29.5L16.5 27M21.5 28.5L20 25.5" stroke="#180713" strokeWidth="1.7" strokeLinecap="round" />
        <circle cx="22.5" cy="31.5" r="3.4" fill="#180713" />
        <circle cx="21.5" cy="30.5" r="1.2" fill="#ffffff" />
        <path d="M45 29.5L47.5 27M42.5 28.5L44 25.5" stroke="#180713" strokeWidth="1.7" strokeLinecap="round" />
        <circle cx="41.5" cy="31.5" r="3.4" fill="#180713" />
        <circle cx="40.5" cy="30.5" r="1.2" fill="#ffffff" />
        {/* Snout & Smile */}
        <ellipse cx="32" cy="41.5" rx="9" ry="6.2" fill="#fce7f3" stroke="#9d174d" strokeWidth="1.6" />
        <ellipse cx="29" cy="41.5" rx="1.7" ry="2.5" fill="#831843" />
        <ellipse cx="35" cy="41.5" rx="1.7" ry="2.5" fill="#831843" />
        <path d="M28.5 50C30.2 51.8 33.8 51.8 35.5 50" stroke="#831843" strokeWidth="1.7" strokeLinecap="round" />
      </g>
    </svg>
  );
}
