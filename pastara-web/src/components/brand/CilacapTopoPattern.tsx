/**
 * Domain-authentic cartographic contour & survey benchmark backdrops inspired by Kabupaten Cilacap.
 * Decorative only (aria-hidden="true"), calibrated strictly to PASTARA Navy (#112B44) and Emerald (#077A57 / #0D986E).
 */
export function CilacapTopoPattern({
  surface = 'light',
  className = '',
}: {
  surface?: 'light' | 'dark';
  className?: string;
}) {
  const isDark = surface === 'dark';

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1440 720"
      fill="none"
      preserveAspectRatio="xMidYMid slice"
      className={`pointer-events-none select-none ${className}`}
    >
      <defs>
        <radialGradient id={`pastara-stage-${surface}`} cx="78%" cy="44%" r="54%">
          <stop
            offset="0%"
            stopColor="#0D986E"
            stopOpacity={isDark ? '0.16' : '0.10'}
          />
          <stop
            offset="55%"
            stopColor={isDark ? '#1A3D5F' : '#112B44'}
            stopOpacity={isDark ? '0.10' : '0.045'}
          />
          <stop offset="100%" stopColor={isDark ? '#112B44' : '#FFFFFF'} stopOpacity="0" />
        </radialGradient>

        <radialGradient id={`pastara-edge-${surface}`} cx="8%" cy="92%" r="36%">
          <stop
            offset="0%"
            stopColor={isDark ? '#34D399' : '#112B44'}
            stopOpacity={isDark ? '0.08' : '0.05'}
          />
          <stop offset="100%" stopColor={isDark ? '#112B44' : '#FFFFFF'} stopOpacity="0" />
        </radialGradient>

        <linearGradient id={`pastara-fade-${surface}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity={isDark ? '0.65' : '0.35'} />
          <stop offset="45%" stopColor="#FFFFFF" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="1" />
        </linearGradient>

        <mask id={`pastara-mask-${surface}`}>
          <rect width="1440" height="720" fill={`url(#pastara-fade-${surface})`} />
        </mask>
      </defs>

      <rect width="1440" height="720" fill={`url(#pastara-stage-${surface})`} />
      <rect width="1440" height="720" fill={`url(#pastara-edge-${surface})`} />

      {!isDark && (
        <path
          d="M780 0H1440V720H690C735 500 755 240 780 0Z"
          fill="#F4F7FA"
          fillOpacity="0.58"
        />
      )}

      <g mask={`url(#pastara-mask-${surface})`}>
        <g
          stroke={isDark ? '#FFFFFF' : '#112B44'}
          strokeWidth="1.2"
          strokeOpacity={isDark ? '0.08' : '0.085'}
        >
          <path d="M-80 615C150 545 340 645 585 565C825 486 985 540 1215 445C1340 394 1410 412 1510 370" />
          <path d="M-90 545C145 470 355 575 605 492C850 412 1015 462 1245 368C1365 318 1425 335 1520 296" />
          <path d="M-60 470C180 395 385 495 635 415C880 336 1050 382 1280 288C1390 243 1445 260 1525 224" />
          <path d="M-40 385C210 315 415 405 665 328C910 252 1085 294 1310 206C1410 166 1465 182 1530 150" />
          <path d="M10 295C255 230 465 310 715 238C960 168 1125 205 1345 122C1430 90 1480 102 1535 76" />
          <path d="M95 198C335 142 545 212 790 145C1025 82 1190 112 1405 32" />
        </g>

        <g
          stroke={isDark ? '#34D399' : '#077A57'}
          strokeWidth="1.25"
          strokeOpacity={isDark ? '0.20' : '0.15'}
        >
          <path d="M440 740C635 610 835 640 1040 530C1205 442 1325 468 1490 392" />
          <path d="M620 -20C785 95 965 55 1145 142C1275 205 1375 188 1495 238" />
        </g>

        <g
          stroke={isDark ? '#34D399' : '#0D986E'}
          strokeWidth="1"
          strokeOpacity={isDark ? '0.18' : '0.20'}
          strokeDasharray="4 8"
        >
          <path d="M760 0V720" />
          <path d="M1320 0V720" />
          <path d="M640 112H1440" />
          <path d="M640 618H1440" />
        </g>

        <g
          stroke={isDark ? '#34D399' : '#077A57'}
          strokeWidth="1.4"
          strokeOpacity={isDark ? '0.38' : '0.32'}
          strokeLinecap="round"
        >
          <path d="M760 104V120M752 112H768" />
          <path d="M1320 104V120M1312 112H1328" />
          <path d="M1320 610V626M1312 618H1328" />
          <path d="M96 610V626M88 618H104" />
        </g>

        <g>
          <circle
            cx="1320"
            cy="112"
            r="26"
            stroke={isDark ? '#34D399' : '#0D986E'}
            strokeWidth="1.1"
            strokeOpacity={isDark ? '0.24' : '0.22'}
          />
          <circle
            cx="1320"
            cy="112"
            r="46"
            stroke={isDark ? '#FFFFFF' : '#112B44'}
            strokeWidth="1"
            strokeOpacity={isDark ? '0.09' : '0.09'}
            strokeDasharray="3 6"
          />
          <circle
            cx="1320"
            cy="112"
            r="3.5"
            fill={isDark ? '#34D399' : '#077A57'}
            fillOpacity={isDark ? '0.65' : '0.45'}
          />

          <circle
            cx="760"
            cy="618"
            r="18"
            stroke={isDark ? '#34D399' : '#0D986E'}
            strokeWidth="1"
            strokeOpacity={isDark ? '0.22' : '0.20'}
          />
          <circle
            cx="760"
            cy="618"
            r="3"
            fill={isDark ? '#34D399' : '#077A57'}
            fillOpacity={isDark ? '0.55' : '0.40'}
          />

          <circle
            cx="96"
            cy="618"
            r="22"
            stroke={isDark ? '#FFFFFF' : '#112B44'}
            strokeWidth="1"
            strokeOpacity={isDark ? '0.10' : '0.09'}
            strokeDasharray="3 6"
          />
        </g>
      </g>
    </svg>
  );
}

/**
 * Band 2 (Cara Kerja PASTARA) backdrop: bottom-left compass arcs + subtle 3-waypoint route motif on Cool Mist.
 */
export function ProcessBandOrnament({ className = '' }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1440 520"
      fill="none"
      preserveAspectRatio="xMidYMid slice"
      className={`pointer-events-none select-none ${className}`}
    >
      <defs>
        <radialGradient id="pastara-process-wash" cx="16%" cy="84%" r="48%">
          <stop offset="0%" stopColor="#0D986E" stopOpacity="0.09" />
          <stop offset="60%" stopColor="#112B44" stopOpacity="0.035" />
          <stop offset="100%" stopColor="#F4F7FA" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="1440" height="520" fill="url(#pastara-process-wash)" />

      {/* Concentric architectural survey arcs anchored in lower-left negative space */}
      <g stroke="#112B44" strokeWidth="1.15" strokeOpacity="0.085">
        <circle cx="110" cy="495" r="145" />
        <circle cx="110" cy="495" r="225" strokeDasharray="5 9" />
        <circle cx="110" cy="495" r="305" />
      </g>

      {/* Subtle 3-waypoint civic route curve echoing steps 01 -> 02 -> 03 */}
      <path
        d="M110 495C195 390 290 365 395 340C475 320 535 280 590 210"
        stroke="#077A57"
        strokeWidth="1.35"
        strokeOpacity="0.22"
        strokeDasharray="4 7"
      />
      <g>
        <circle cx="215" cy="404" r="10" stroke="#0D986E" strokeWidth="1" strokeOpacity="0.26" />
        <circle cx="215" cy="404" r="3.2" fill="#077A57" fillOpacity="0.52" />

        <circle cx="385" cy="342" r="10" stroke="#0D986E" strokeWidth="1" strokeOpacity="0.26" />
        <circle cx="385" cy="342" r="3.2" fill="#077A57" fillOpacity="0.52" />

        <circle cx="540" cy="264" r="10" stroke="#0D986E" strokeWidth="1" strokeOpacity="0.26" />
        <circle cx="540" cy="264" r="3.2" fill="#077A57" fillOpacity="0.52" />
      </g>

      {/* Crisp right-margin survey registration ticks */}
      <g stroke="#077A57" strokeWidth="1.25" strokeOpacity="0.24" strokeLinecap="round">
        <path d="M1356 82V98M1348 90H1364" />
        <path d="M1356 422V438M1348 430H1364" />
      </g>
      <path
        d="M1356 120V400"
        stroke="#112B44"
        strokeWidth="1"
        strokeOpacity="0.08"
        strokeDasharray="3 8"
      />
    </svg>
  );
}

/**
 * Band 3 (Bukti Penanganan Nyata) backdrop: crisp upper-right mist ribbon & cartographic corner waves on White.
 */
export function FieldProofBandOrnament({ className = '' }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1440 760"
      fill="none"
      preserveAspectRatio="xMidYMid slice"
      className={`pointer-events-none select-none ${className}`}
    >
      <defs>
        <radialGradient id="pastara-proof-tr" cx="88%" cy="14%" r="42%">
          <stop offset="0%" stopColor="#0D986E" stopOpacity="0.085" />
          <stop offset="55%" stopColor="#112B44" stopOpacity="0.03" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="pastara-proof-bl" cx="10%" cy="88%" r="34%">
          <stop offset="0%" stopColor="#112B44" stopOpacity="0.045" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="1440" height="760" fill="url(#pastara-proof-tr)" />
      <rect width="1440" height="760" fill="url(#pastara-proof-bl)" />

      {/* Subtle architectural mist wedge framing upper-right */}
      <path d="M960 0H1440V265C1275 215 1105 160 960 0Z" fill="#F4F7FA" fillOpacity="0.72" />

      {/* Delicate upper-right & lower-left contour lines */}
      <g stroke="#112B44" strokeWidth="1.15" strokeOpacity="0.075">
        <path d="M900 -10C1050 95 1220 80 1465 185" />
        <path d="M970 -20C1110 70 1265 52 1475 142" />
        <path d="M-40 610C140 570 260 660 445 775" />
        <path d="M-40 670C120 638 225 710 365 780" />
      </g>

      <path
        d="M1035 -10C1165 62 1295 36 1470 112"
        stroke="#077A57"
        strokeWidth="1.2"
        strokeOpacity="0.18"
      />

      {/* Minimal surveyor benchmark marks */}
      <g>
        <circle cx="1340" cy="96" r="24" stroke="#0D986E" strokeWidth="1" strokeOpacity="0.24" />
        <circle
          cx="1340"
          cy="96"
          r="40"
          stroke="#112B44"
          strokeWidth="1"
          strokeOpacity="0.08"
          strokeDasharray="3 6"
        />
        <circle cx="1340" cy="96" r="3" fill="#077A57" fillOpacity="0.45" />
      </g>

      <g stroke="#077A57" strokeWidth="1.35" strokeOpacity="0.28" strokeLinecap="round">
        <path d="M84 676V692M76 684H92" />
        <path d="M1340 664V680M1332 672H1348" />
      </g>
    </svg>
  );
}

/**
 * Band 5 (Closing CTA Card) backdrop: sweeping horizon contours & survey ring framing the CTA actions.
 */
export function ClosingCtaOrnament({ className = '' }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1200 220"
      fill="none"
      preserveAspectRatio="xMidYMid slice"
      className={`pointer-events-none select-none ${className}`}
    >
      <defs>
        <radialGradient id="pastara-cta-glow" cx="86%" cy="50%" r="48%">
          <stop offset="0%" stopColor="#0D986E" stopOpacity="0.11" />
          <stop offset="60%" stopColor="#112B44" stopOpacity="0.04" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="1200" height="220" fill="url(#pastara-cta-glow)" />

      {/* Sweeping coastal horizon curves entering behind the right CTA cluster */}
      <g stroke="#112B44" strokeWidth="1.15" strokeOpacity="0.085">
        <path d="M620 235C765 145 920 175 1225 45" />
        <path d="M700 235C840 165 980 188 1230 92" />
      </g>
      <path
        d="M540 235C705 125 875 152 1220 8"
        stroke="#077A57"
        strokeWidth="1.3"
        strokeOpacity="0.20"
      />

      {/* Survey benchmark ring & crosshair anchored neatly near right corner */}
      <g>
        <circle cx="1128" cy="48" r="24" stroke="#0D986E" strokeWidth="1" strokeOpacity="0.24" />
        <circle
          cx="1128"
          cy="48"
          r="42"
          stroke="#112B44"
          strokeWidth="1"
          strokeOpacity="0.08"
          strokeDasharray="3 6"
        />
        <circle cx="1128" cy="48" r="3" fill="#077A57" fillOpacity="0.48" />
      </g>
      <g stroke="#077A57" strokeWidth="1.3" strokeOpacity="0.28" strokeLinecap="round">
        <path d="M776 34V48M769 41H783" />
      </g>
    </svg>
  );
}
