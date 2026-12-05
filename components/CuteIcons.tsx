import React from "react";

export function CuteLighthouse({ className = "w-11 h-11" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="lhBeamLeft" x1="24" y1="18" x2="2" y2="18" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fef08a" stopOpacity="0.6" />
          <stop offset="100%" stopColor="#fef08a" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="lhBeamRight" x1="40" y1="18" x2="62" y2="18" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fef08a" stopOpacity="0.6" />
          <stop offset="100%" stopColor="#fef08a" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="lhTower" x1="24" y1="24" x2="40" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#cbd5e1" />
        </linearGradient>
      </defs>
      <polygon points="24,18 2,9 2,27" fill="url(#lhBeamLeft)" />
      <polygon points="40,18 62,9 62,27" fill="url(#lhBeamRight)" />
      <ellipse cx="32" cy="58" rx="22" ry="4" fill="#4a1f3f" />
      <path d="M24 56L26 24H38L40 56H24Z" fill="url(#lhTower)" />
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
  return (
    <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
      <defs>
        {/* Hat & Hood Leather Shading */}
        <linearGradient id="pdHatGrad" x1="22" y1="8" x2="54" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3b263d" />
          <stop offset="55%" stopColor="#1e1021" />
          <stop offset="100%" stopColor="#0f0611" />
        </linearGradient>
        <linearGradient id="pdHoodGrad" x1="16" y1="26" x2="46" y2="62" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#331c36" />
          <stop offset="60%" stopColor="#1c0d1f" />
          <stop offset="100%" stopColor="#0d040f" />
        </linearGradient>
        {/* Sculpted Ivory / Bone Beak Shading */}
        <linearGradient id="pdBeakTop" x1="36" y1="30" x2="72" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fffbeb" />
          <stop offset="55%" stopColor="#f3e8d2" />
          <stop offset="100%" stopColor="#cbb89d" />
        </linearGradient>
        <linearGradient id="pdBeakBottom" x1="36" y1="42" x2="70" y2="55" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#cbb89d" />
          <stop offset="100%" stopColor="#8c765c" />
        </linearGradient>
        {/* Brass Goggle Rim & Amber Glass */}
        <linearGradient id="pdBrass" x1="28" y1="28" x2="42" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fde68a" />
          <stop offset="50%" stopColor="#d97706" />
          <stop offset="100%" stopColor="#78350f" />
        </linearGradient>
        <radialGradient id="pdLens" cx="34" cy="34" r="7" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fef9c3" />
          <stop offset="55%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#451a03" />
        </radialGradient>
        {/* Cloak Shading */}
        <linearGradient id="pdCloak" x1="14" y1="54" x2="54" y2="76" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#4a1d3d" />
          <stop offset="100%" stopColor="#190714" />
        </linearGradient>
      </defs>

      {/* Cloak Shoulders & High Collar */}
      <path
        d="M10 74C13 60 22 54 34 54C46 54 53 60 56 74H10Z"
        fill="url(#pdCloak)"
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

      {/* Leather Hood / Cowl */}
      <path
        d="M19 26C16 36 16 49 23 57C29 63 40 62 46 54L50 44L19 26Z"
        fill="url(#pdHoodGrad)"
        stroke="#0f0611"
        strokeWidth="2"
      />
      {/* Hood Leather Seam & Stitches */}
      <path
        d="M25 28C23 39 24 49 28 57"
        stroke="#6b305b"
        strokeWidth="1.3"
        strokeDasharray="2.5 2.5"
      />

      {/* Wide-Brimmed Plague Doctor Hat (Back Brim) */}
      <ellipse
        cx="35"
        cy="24"
        rx="29"
        ry="6.5"
        transform="rotate(-6 35 24)"
        fill="url(#pdHatGrad)"
        stroke="#0f0611"
        strokeWidth="2"
      />
      {/* Hat Crown */}
      <path
        d="M21 23L23.5 10C24 8 28 7 34 6.5C40 6 44 6.8 45 8.8L48.5 21.5L21 23Z"
        fill="url(#pdHatGrad)"
        stroke="#0f0611"
        strokeWidth="2"
      />
      {/* Deep Plum Ribbon Band & Brass Buckle */}
      <path d="M21.6 19.5L47.9 18L48.5 21.5L21 23L21.6 19.5Z" fill="#831843" />
      <rect
        x="33"
        y="17.2"
        width="7.5"
        height="5.5"
        rx="1.2"
        transform="rotate(-4 33 17.2)"
        stroke="url(#pdBrass)"
        strokeWidth="1.8"
        fill="#1e1021"
      />

      {/* Sculpted Curved Beak (Lower Jaw Shadow + Upper Ridge) */}
      <path
        d="M38 41C48 42 58 46 69 53C60 55 48 53 38 48V41Z"
        fill="url(#pdBeakBottom)"
        stroke="#1e1021"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M37 31C49 31.5 61 38 71 52.5C61 50.5 49 46.5 38 42.5L37 31Z"
        fill="url(#pdBeakTop)"
        stroke="#1e1021"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      {/* Beak Center Ridge & Cross-Stitching */}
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
      {/* Nostril Vent */}
      <ellipse cx="56" cy="44.5" rx="1.8" ry="1.1" transform="rotate(24 56 44.5)" fill="#3b263d" />

      {/* Brass-Rimmed Glass Goggle */}
      <circle
        cx="35"
        cy="35"
        r="7.5"
        fill="url(#pdBrass)"
        stroke="#0f0611"
        strokeWidth="1.6"
      />
      <circle cx="35" cy="35" r="5.3" fill="url(#pdLens)" />
      {/* Goggle Rivets & Glass Specular Highlight */}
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
  return (
    <svg viewBox="0 0 140 72" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="duoLeather" x1="15" y1="10" x2="55" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3b263d" />
          <stop offset="100%" stopColor="#120714" />
        </linearGradient>
        <linearGradient id="duoBeakLeft" x1="34" y1="30" x2="62" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fffbeb" />
          <stop offset="100%" stopColor="#cbb89d" />
        </linearGradient>
        <linearGradient id="duoBeakRight" x1="106" y1="30" x2="78" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ecfdf5" />
          <stop offset="100%" stopColor="#94a3b8" />
        </linearGradient>
        <radialGradient id="duoAmberLens" cx="31" cy="33" r="5.5" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fef9c3" />
          <stop offset="65%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#451a03" />
        </radialGradient>
        <radialGradient id="duoEmeraldLens" cx="109" cy="33" r="5.5" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#d1fae5" />
          <stop offset="65%" stopColor="#10b981" />
          <stop offset="100%" stopColor="#064e3b" />
        </radialGradient>
      </defs>

      {/* Left Doctor (Crimson Collar & Amber Lens) */}
      <path d="M10 66C13 54 20 50 30 50C40 50 46 54 48 66H10Z" fill="#501733" stroke="#0f0611" strokeWidth="1.6" />
      <path d="M18 25C16 35 17 46 23 52C28 56 37 55 42 48L45 39L18 25Z" fill="url(#duoLeather)" stroke="#0f0611" strokeWidth="1.6" />
      <ellipse cx="31" cy="23" rx="23" ry="5" transform="rotate(-5 31 23)" fill="url(#duoLeather)" stroke="#0f0611" strokeWidth="1.6" />
      <path d="M20 22L22 11C23 9 37 8 39 10L42 21L20 22Z" fill="url(#duoLeather)" stroke="#0f0611" strokeWidth="1.6" />
      <path d="M20.5 19L41.5 17.8L42 21L20 22L20.5 19Z" fill="#be185d" />
      <path d="M34 29C44 30 54 36 62 48C53 47 43 43 34 39V29Z" fill="url(#duoBeakLeft)" stroke="#1e1021" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M35 34.5C44 36 52 40 60 47" stroke="#a89276" strokeWidth="1.1" />
      <circle cx="31" cy="33" r="6" fill="#d97706" stroke="#0f0611" strokeWidth="1.4" />
      <circle cx="31" cy="33" r="4.2" fill="url(#duoAmberLens)" />
      <circle cx="29.6" cy="31.6" r="1.2" fill="#ffffff" />

      {/* Right Doctor (Emerald Collar & Emerald Lens) */}
      <path d="M92 66C94 54 100 50 110 50C120 50 127 54 130 66H92Z" fill="#064e3b" stroke="#0f0611" strokeWidth="1.6" />
      <path d="M122 25C124 35 123 46 117 52C112 56 103 55 98 48L95 39L122 25Z" fill="url(#duoLeather)" stroke="#0f0611" strokeWidth="1.6" />
      <ellipse cx="109" cy="23" rx="23" ry="5" transform="rotate(5 109 23)" fill="url(#duoLeather)" stroke="#0f0611" strokeWidth="1.6" />
      <path d="M120 22L118 11C117 9 103 8 101 10L98 21L120 22Z" fill="url(#duoLeather)" stroke="#0f0611" strokeWidth="1.6" />
      <path d="M119.5 19L98.5 17.8L98 21L120 22L119.5 19Z" fill="#059669" />
      <path d="M106 29C96 30 86 36 78 48C87 47 97 43 106 39V29Z" fill="url(#duoBeakRight)" stroke="#1e1021" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M105 34.5C96 36 88 40 80 47" stroke="#64748b" strokeWidth="1.1" />
      <circle cx="109" cy="33" r="6" fill="#cbd5e1" stroke="#0f0611" strokeWidth="1.4" />
      <circle cx="109" cy="33" r="4.2" fill="url(#duoEmeraldLens)" />
      <circle cx="107.6" cy="31.6" r="1.2" fill="#ffffff" />

      {/* Center Glowing Apothecary Vial */}
      <rect x="66.5" y="45" width="7" height="3.5" rx="1" fill="#d97706" />
      <path d="M65 48.5H75L77 58C77 61 74 63 70 63C66 63 63 61 63 58L65 48.5Z" fill="#2e1038" stroke="#f472b6" strokeWidth="1.4" />
      <path d="M64.5 55H75.5L76.3 58.2C76.3 60.5 73.5 62.2 70 62.2C66.5 62.2 63.7 60.5 63.7 58.2L64.5 55Z" fill="#f472b6" opacity="0.85" />
    </svg>
  );
}
