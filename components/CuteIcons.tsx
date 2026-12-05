import React from "react";

export function CuteLighthouse({ className = "w-11 h-11" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <polygon points="24,18 4,10 4,26" fill="#fde68a" opacity="0.35" />
      <polygon points="40,18 60,10 60,26" fill="#fde68a" opacity="0.35" />
      <ellipse cx="32" cy="58" rx="22" ry="4" fill="#5c274e" />
      <path d="M24 56L26 24H38L40 56H24Z" fill="#ffffff" />
      <polygon points="25.3,34 38.7,34 39.2,42 24.8,42" fill="#e11d48" />
      <polygon points="24.5,48 39.5,48 40,56 24,56" fill="#e11d48" />
      <rect x="25" y="14" width="14" height="10" rx="2" fill="#fef08a" stroke="#ffffff" strokeWidth="1.5" />
      <path d="M22 14L32 5L42 14H22Z" fill="#e11d48" />
      <circle cx="32" cy="4" r="2" fill="#fde68a" />
      <path d="M29.5 56V51C29.5 49.6 30.6 48.5 32 48.5C33.4 48.5 34.5 49.6 34.5 51V56H29.5Z" fill="#33142b" />
    </svg>
  );
}

export function PlagueDoctorMask({ className = "w-14 h-14" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      {/* Wide-brimmed plague doctor hat */}
      <ellipse cx="30" cy="20" rx="24" ry="5" fill="#180713" stroke="#f472b6" strokeWidth="1.5" />
      <path d="M18 20L21 8C21 6.5 23 5.5 30 5.5C37 5.5 39 6.5 39 8L42 20H18Z" fill="#180713" stroke="#f472b6" strokeWidth="1.5" />
      {/* Hat band & buckle */}
      <rect x="19" y="16" width="22" height="3.5" fill="#831843" />
      <rect x="27" y="15.3" width="6" height="4.8" rx="1" stroke="#fde047" strokeWidth="1.3" fill="none" />
      {/* Hood / Mask base */}
      <path d="M17 22C17 22 15 36 22 44C26 48 33 48 37 44L41 37L17 22Z" fill="#2b1024" stroke="#e4c7dc" strokeWidth="1.5" />
      {/* Iconic curved beak */}
      <path
        d="M34 26C42 27 51 32 57 42C51 43 43 41 35 37L34 26Z"
        fill="#f8fafc"
        stroke="#f472b6"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      {/* Beak seam & breathing vents */}
      <path d="M35 32C42 33 49 36 55 41" stroke="#9d4edd" strokeWidth="1.2" strokeLinecap="round" />
      <circle cx="44" cy="33" r="1" fill="#33142b" />
      <circle cx="48" cy="35.5" r="1" fill="#33142b" />
      {/* Glowing goggle lens */}
      <circle cx="28" cy="29" r="5.5" fill="#180713" stroke="#fde047" strokeWidth="1.8" />
      <circle cx="28" cy="29" r="3.2" fill="#fef08a" opacity="0.85" />
      <circle cx="26.8" cy="27.8" r="1.1" fill="#ffffff" />
      {/* Cloak collar */}
      <path d="M14 54C16 47 22 45 30 45C38 45 44 47 46 54" fill="#180713" stroke="#f472b6" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function PlagueDoctorDuo({ className = "w-28 h-14" }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 64" fill="none" className={className} aria-hidden="true">
      {/* Left Mask (Rose & Gold) */}
      <ellipse cx="30" cy="21" rx="20" ry="4.2" fill="#180713" stroke="#f472b6" strokeWidth="1.4" />
      <path d="M20 21L22 10H38L40 21H20Z" fill="#180713" stroke="#f472b6" strokeWidth="1.4" />
      <rect x="20.5" y="17.5" width="19" height="3" fill="#be185d" />
      <path d="M19 23C19 35 23 44 31 45L38 37L19 23Z" fill="#2b1024" stroke="#e4c7dc" strokeWidth="1.4" />
      <path d="M33 26C40 27 47 32 52 40C46 41 39 39 33 36V26Z" fill="#ffffff" stroke="#f472b6" strokeWidth="1.4" />
      <circle cx="28" cy="29" r="4.8" fill="#180713" stroke="#fde047" strokeWidth="1.6" />
      <circle cx="28" cy="29" r="2.5" fill="#fde047" />

      {/* Right Mask (Facing Left, Emerald & Silver) */}
      <ellipse cx="90" cy="21" rx="20" ry="4.2" fill="#180713" stroke="#6ee7b7" strokeWidth="1.4" />
      <path d="M80 21L82 10H98L100 21H80Z" fill="#180713" stroke="#6ee7b7" strokeWidth="1.4" />
      <rect x="80.5" y="17.5" width="19" height="3" fill="#065f46" />
      <path d="M101 23C101 35 97 44 89 45L82 37L101 23Z" fill="#2b1024" stroke="#e4c7dc" strokeWidth="1.4" />
      <path d="M87 26C80 27 73 32 68 40C74 41 81 39 87 36V26Z" fill="#f8fafc" stroke="#6ee7b7" strokeWidth="1.4" />
      <circle cx="92" cy="29" r="4.8" fill="#180713" stroke="#6ee7b7" strokeWidth="1.6" />
      <circle cx="92" cy="29" r="2.5" fill="#6ee7b7" />

      {/* Center crossed apothecary vial / star */}
      <circle cx="60" cy="48" r="7" fill="#411a37" stroke="#fde047" strokeWidth="1.4" />
      <path d="M60 44V52M56 48H64" stroke="#fde047" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}
