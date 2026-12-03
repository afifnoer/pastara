/**
 * Subtle cool-slate architectural contour & grid line-art inspired by Kabupaten Cilacap.
 * Decorative only (aria-hidden="true"), calibrated for bright Crisp Civic Daylight surfaces.
 */
export function CilacapTopoPattern({ className = '' }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1200 640"
      fill="none"
      preserveAspectRatio="xMidYMid slice"
      className={`pointer-events-none select-none ${className}`}
    >
      <g stroke="#94A3B8" strokeWidth="1" strokeOpacity="0.18">
        <path d="M-60 520C140 460 280 560 470 490C660 420 820 470 1020 390C1140 342 1210 365 1280 330" />
        <path d="M-80 460C120 395 270 495 480 425C690 355 835 395 1045 320C1165 277 1220 295 1290 265" />
        <path d="M-60 390C150 325 310 420 510 350C710 280 865 315 1080 245C1195 208 1245 225 1300 198" />
        <path d="M-40 315C175 255 340 340 545 270C750 200 905 235 1110 168C1215 134 1265 150 1310 130" />
        <path d="M-20 235C205 180 375 255 585 190C795 125 945 155 1145 92C1235 64 1280 78 1320 60" />
        <path d="M40 145C245 100 420 165 630 105C840 45 985 75 1185 18" />
      </g>
      <g stroke="#0D986E" strokeWidth="1" strokeOpacity="0.16" strokeDasharray="4 8">
        <path d="M720 -20V660" />
        <path d="M1020 -20V660" />
        <path d="M-20 340H1220" />
      </g>
      <g fill="#0D986E" fillOpacity="0.32">
        <circle cx="720" cy="340" r="3" />
        <circle cx="1020" cy="340" r="3" />
        <circle cx="1020" cy="175" r="2.5" />
      </g>
    </svg>
  );
}
