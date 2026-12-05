import React from "react";

export function CuteLighthouse({ className = "w-11 h-11" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      {/* Warm light beams */}
      <polygon points="24,18 4,10 4,26" fill="#fde68a" opacity="0.35" />
      <polygon points="40,18 60,10 60,26" fill="#fde68a" opacity="0.35" />
      {/* Rocks */}
      <ellipse cx="32" cy="58" rx="22" ry="4" fill="#5c274e" />
      {/* Tower stripes (red & white) */}
      <path d="M24 56L26 24H38L40 56H24Z" fill="#ffffff" />
      <polygon points="25.3,34 38.7,34 39.2,42 24.8,42" fill="#e11d48" />
      <polygon points="24.5,48 39.5,48 40,56 24,56" fill="#e11d48" />
      {/* Lantern room */}
      <rect x="25" y="14" width="14" height="10" rx="2" fill="#fef08a" stroke="#ffffff" strokeWidth="1.5" />
      {/* Roof */}
      <path d="M22 14L32 5L42 14H22Z" fill="#e11d48" />
      <circle cx="32" cy="4" r="2" fill="#fde68a" />
      {/* Cute door */}
      <path d="M29.5 56V51C29.5 49.6 30.6 48.5 32 48.5C33.4 48.5 34.5 49.6 34.5 51V56H29.5Z" fill="#33142b" />
    </svg>
  );
}

export function CuteBlackCat({ className = "w-12 h-12" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      {/* Tail */}
      <path d="M44 48C52 46 55 38 51 33" stroke="#18121e" strokeWidth="4.5" strokeLinecap="round" />
      {/* Body */}
      <ellipse cx="32" cy="44" rx="13" ry="12" fill="#18121e" stroke="#6b305b" strokeWidth="1.5" />
      {/* Head */}
      <circle cx="32" cy="27" r="11" fill="#18121e" stroke="#6b305b" strokeWidth="1.5" />
      {/* Ears */}
      <polygon points="22,21 20,10 29,17" fill="#18121e" stroke="#6b305b" strokeWidth="1.5" />
      <polygon points="42,21 44,10 35,17" fill="#18121e" stroke="#6b305b" strokeWidth="1.5" />
      <polygon points="22.5,19 21.5,13 27,17" fill="#f472b6" />
      <polygon points="41.5,19 42.5,13 37,17" fill="#f472b6" />
      {/* Big cute eyes */}
      <circle cx="28" cy="26" r="2.3" fill="#fde047" />
      <circle cx="36" cy="26" r="2.3" fill="#fde047" />
      <circle cx="28.6" cy="25.4" r="0.9" fill="#ffffff" />
      <circle cx="36.6" cy="25.4" r="0.9" fill="#ffffff" />
      {/* Nose & whiskers */}
      <polygon points="31,29 33,29 32,30.5" fill="#f472b6" />
      <path d="M29.5 31.5Q32 33 34.5 31.5" stroke="#f9a8d4" strokeWidth="1.3" strokeLinecap="round" />
      <line x1="17" y1="27" x2="23" y2="28" stroke="#e4c7dc" strokeWidth="1" />
      <line x1="41" y1="28" x2="47" y2="27" stroke="#e4c7dc" strokeWidth="1" />
      {/* Paws */}
      <ellipse cx="27" cy="54" rx="3.5" ry="2.2" fill="#ffffff" />
      <ellipse cx="37" cy="54" rx="3.5" ry="2.2" fill="#ffffff" />
    </svg>
  );
}

export function CuteCalicoAndSilkie({ className = "w-24 h-12" }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 64" fill="none" className={className} aria-hidden="true">
      {/* Left: Cute Calico Cat */}
      <ellipse cx="30" cy="45" rx="12" ry="11" fill="#ffffff" />
      <circle cx="30" cy="28" r="10.5" fill="#ffffff" />
      <polygon points="20,22 19,11 27,18" fill="#fb923c" />
      <polygon points="40,22 41,11 33,18" fill="#1e1b24" />
      {/* Calico patches */}
      <circle cx="24" cy="25" r="4.5" fill="#fb923c" />
      <circle cx="36" cy="43" r="5" fill="#1e1b24" />
      <circle cx="26" cy="27" r="1.8" fill="#1e1b24" />
      <circle cx="34" cy="27" r="1.8" fill="#1e1b24" />
      <polygon points="29,30 31,30 30,31.3" fill="#f472b6" />
      <path d="M27.5 32.5Q30 34 32.5 32.5" stroke="#33142b" strokeWidth="1.3" strokeLinecap="round" />

      {/* Right: Fluffy White Silkie Chicken */}
      <ellipse cx="86" cy="43" rx="13" ry="11" fill="#ffffff" />
      {/* Fluffy pom-pom crest */}
      <circle cx="84" cy="22" r="6" fill="#ffffff" />
      <circle cx="80" cy="20" r="4.5" fill="#f8fafc" />
      <circle cx="88" cy="20" r="4.5" fill="#f8fafc" />
      <circle cx="84" cy="18" r="4.5" fill="#ffffff" />
      {/* Head & cute beak */}
      <circle cx="85" cy="28" r="7.5" fill="#ffffff" />
      <circle cx="82" cy="27" r="1.5" fill="#1e1b24" />
      <polygon points="75,28 79,26.5 79,29.5" fill="#fbbf24" />
      {/* Blush & feet */}
      <circle cx="83" cy="30" r="1.6" fill="#f9a8d4" />
      <path d="M82 54V58M80 58H84M90 54V58M88 58H92" stroke="#fbbf24" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}
