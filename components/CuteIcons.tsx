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
        <linearGradient id={`pdHatGrad-${uid}`} x1="22" y1="8" x2="54" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3b263d" />
          <stop offset="55%" stopColor="#1e1021" />
          <stop offset="100%" stopColor="#0f0611" />
        </linearGradient>
        <linearGradient id={`pdHoodGrad-${uid}`} x1="16" y1="26" x2="46" y2="62" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#331c36" />
          <stop offset="60%" stopColor="#1c0d1f" />
          <stop offset="100%" stopColor="#0d040f" />
        </linearGradient>
        <linearGradient id={`pdBeakTop-${uid}`} x1="36" y1="30" x2="72" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fffbeb" />
          <stop offset="55%" stopColor="#f3e8d2" />
          <stop offset="100%" stopColor="#cbb89d" />
        </linearGradient>
        <linearGradient id={`pdBeakBottom-${uid}`} x1="36" y1="42" x2="70" y2="55" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#cbb89d" />
          <stop offset="100%" stopColor="#8c765c" />
        </linearGradient>
        <linearGradient id={`pdBrass-${uid}`} x1="28" y1="28" x2="42" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fde68a" />
          <stop offset="50%" stopColor="#d97706" />
          <stop offset="100%" stopColor="#78350f" />
        </linearGradient>
        <radialGradient id={`pdLens-${uid}`} cx="34" cy="34" r="7" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fef9c3" />
          <stop offset="55%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#451a03" />
        </radialGradient>
        <linearGradient id={`pdCloak-${uid}`} x1="14" y1="54" x2="54" y2="76" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#4a1d3d" />
          <stop offset="100%" stopColor="#190714" />
        </linearGradient>
      </defs>

      <path
        d="M10 74C13 60 22 54 34 54C46 54 53 60 56 74H10Z"
        fill={`url(#pdCloak-${uid})`}
        stroke="#0f0611"
        strokeWidth="2"
      />
      <path
        d="M18 56L26 65L34 58L42 65L48 56"
        stroke="#9d4edd"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.7"
      />

      <path
        d="M19 26C16 36 16 49 23 57C29 63 40 62 46 54L50 44L19 26Z"
        fill={`url(#pdHoodGrad-${uid})`}
        stroke="#0f0611"
        strokeWidth="2"
      />
      <path
        d="M25 28C23 39 24 49 28 57"
        stroke="#6b305b"
        strokeWidth="1.3"
        strokeDasharray="2.5 2.5"
      />

      <ellipse
        cx="35"
        cy="24"
        rx="29"
        ry="6.5"
        transform="rotate(-6 35 24)"
        fill={`url(#pdHatGrad-${uid})`}
        stroke="#0f0611"
        strokeWidth="2"
      />
      <path
        d="M21 23L23.5 10C24 8 28 7 34 6.5C40 6 44 6.8 45 8.8L48.5 21.5L21 23Z"
        fill={`url(#pdHatGrad-${uid})`}
        stroke="#0f0611"
        strokeWidth="2"
      />
      <path d="M21.6 19.5L47.9 18L48.5 21.5L21 23L21.6 19.5Z" fill="#831843" />
      <rect
        x="33"
        y="17.2"
        width="7.5"
        height="5.5"
        rx="1.2"
        transform="rotate(-4 33 17.2)"
        stroke={`url(#pdBrass-${uid})`}
        strokeWidth="1.8"
        fill="#1e1021"
      />

      <path
        d="M38 41C48 42 58 46 69 53C60 55 48 53 38 48V41Z"
        fill={`url(#pdBeakBottom-${uid})`}
        stroke="#1e1021"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M37 31C49 31.5 61 38 71 52.5C61 50.5 49 46.5 38 42.5L37 31Z"
        fill={`url(#pdBeakTop-${uid})`}
        stroke="#1e1021"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M39 36.5C50 38 60 43 69 51.5"
        stroke="#a89276"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <path
        d="M47 36.5L46 39.5M53 38.5L51.8 41.5M59 41.5L57.5 44.2"
        stroke="#8c765c"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <ellipse cx="56" cy="44.5" rx="1.8" ry="1.1" transform="rotate(24 56 44.5)" fill="#3b263d" />

      <circle
        cx="35"
        cy="35"
        r="7.5"
        fill={`url(#pdBrass-${uid})`}
        stroke="#0f0611"
        strokeWidth="1.6"
      />
      <circle cx="35" cy="35" r="5.3" fill={`url(#pdLens-${uid})`} />
      <circle cx="35" cy="28.6" r="0.8" fill="#fef08a" />
      <circle cx="35" cy="41.4" r="0.8" fill="#78350f" />
      <ellipse
        cx="33.2"
        cy="33"
        rx="2.1"
        ry="1.2"
        transform="rotate(-30 33.2 33)"
        fill="#ffffff"
        opacity="0.85"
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
        <path d="M19 29.5L16.5 27M21.5 28.5L20 25.5" stroke="#180713" strokeWidth="1.7" strokeLinecap="round" />
        <circle cx="22.5" cy="31.5" r="3.4" fill="#180713" />
        <circle cx="21.5" cy="30.5" r="1.2" fill="#ffffff" />
        <path d="M45 29.5L47.5 27M42.5 28.5L44 25.5" stroke="#180713" strokeWidth="1.7" strokeLinecap="round" />
        <circle cx="41.5" cy="31.5" r="3.4" fill="#180713" />
        <circle cx="40.5" cy="30.5" r="1.2" fill="#ffffff" />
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
        <path d="M19 29.5L16.5 27M21.5 28.5L20 25.5" stroke="#180713" strokeWidth="1.7" strokeLinecap="round" />
        <circle cx="22.5" cy="31.5" r="3.4" fill="#180713" />
        <circle cx="21.5" cy="30.5" r="1.2" fill="#ffffff" />
        <path d="M45 29.5L47.5 27M42.5 28.5L44 25.5" stroke="#180713" strokeWidth="1.7" strokeLinecap="round" />
        <circle cx="41.5" cy="31.5" r="3.4" fill="#180713" />
        <circle cx="40.5" cy="30.5" r="1.2" fill="#ffffff" />
        <ellipse cx="32" cy="41.5" rx="9" ry="6.2" fill="#fce7f3" stroke="#9d174d" strokeWidth="1.6" />
        <ellipse cx="29" cy="41.5" rx="1.7" ry="2.5" fill="#831843" />
        <ellipse cx="35" cy="41.5" rx="1.7" ry="2.5" fill="#831843" />
        <path d="M28.5 50C30.2 51.8 33.8 51.8 35.5 50" stroke="#831843" strokeWidth="1.7" strokeLinecap="round" />
      </g>
    </svg>
  );
}
