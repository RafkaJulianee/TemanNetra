import React from "react";

interface IconProps {
  className?: string;
}

const baseProps = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2.25,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

export function HomeNavIcon({ className = "w-6 h-6" }: IconProps) {
  return (
    <svg {...baseProps} className={className}>
      <path d="M4 10.5L12 4l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5H5.5A1.5 1.5 0 0 1 4 19v-8.5z" />
      <path d="M9.5 20.5v-6h5v6" />
    </svg>
  );
}

export function HistoryNavIcon({ className = "w-6 h-6" }: IconProps) {
  return (
    <svg {...baseProps} className={className}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5v5l3.2 2" />
    </svg>
  );
}

export function ResultNavIcon({ className = "w-6 h-6" }: IconProps) {
  return (
    <svg {...baseProps} className={className}>
      <path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12z" />
      <circle cx="12" cy="12" r="2.8" fill="currentColor" />
    </svg>
  );
}

export function SettingsNavIcon({ className = "w-6 h-6" }: IconProps) {
  return (
    <svg {...baseProps} className={className}>
      <path d="M18 8.5a6 6 0 1 0-12 0c0 5.5-2.5 7-2.5 7h17s-2.5-1.5-2.5-7z" />
      <path d="M10.2 19a2 2 0 0 0 3.6 0" />
    </svg>
  );
}

export function BellIcon({ className = "w-5 h-5" }: IconProps) {
  return (
    <svg {...baseProps} className={className}>
      <path d="M18 8.5a6 6 0 1 0-12 0c0 5.5-2.5 7-2.5 7h17s-2.5-1.5-2.5-7z" />
      <path d="M10.2 19a2 2 0 0 0 3.6 0" />
    </svg>
  );
}

export function PlusIcon({ className = "w-6 h-6" }: IconProps) {
  return (
    <svg {...baseProps} strokeWidth={2.6} className={className}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

export function BackIcon({ className = "w-5 h-5" }: IconProps) {
  return (
    <svg {...baseProps} strokeWidth={2.5} className={className}>
      <path d="M15 6l-6 6 6 6" />
    </svg>
  );
}

export function CloseIcon({ className = "w-5 h-5" }: IconProps) {
  return (
    <svg {...baseProps} strokeWidth={2.5} className={className}>
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

export function SpeakerIcon({ className = "w-5 h-5" }: IconProps) {
  return (
    <svg {...baseProps} className={className}>
      <path d="M11 5L6 9H3v6h3l5 4V5z" fill="currentColor" stroke="none" />
      <path d="M15.5 8.8a4.5 4.5 0 0 1 0 6.4" />
      <path d="M18.4 6.2a8.2 8.2 0 0 1 0 11.6" />
    </svg>
  );
}

export function MicIcon({ className = "w-7 h-7" }: IconProps) {
  return (
    <svg {...baseProps} className={className}>
      <rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" stroke="none" />
      <path d="M5.5 11a6.5 6.5 0 0 0 13 0" />
      <path d="M12 17.5V21M8.5 21h7" />
    </svg>
  );
}

export function CameraIcon({ className = "w-6 h-6" }: IconProps) {
  return (
    <svg {...baseProps} className={className}>
      <path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h2l1.6-2h3.8l1.6 2h2A2.5 2.5 0 0 1 20 8.5v9A2.5 2.5 0 0 1 17.5 20h-11A2.5 2.5 0 0 1 4 17.5v-9z" />
      <circle cx="12" cy="13" r="3.4" />
    </svg>
  );
}

export function PhoneIcon({ className = "w-5 h-5" }: IconProps) {
  return (
    <svg {...baseProps} className={className}>
      <path d="M6.6 3.8h3.1l1.5 4.1-2.1 1.5a12.5 12.5 0 0 0 5.5 5.5l1.5-2.1 4.1 1.5v3.1a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.6 6a2 2 0 0 1 2-2.2z" />
    </svg>
  );
}

export function MoreIcon({ className = "w-5 h-5" }: IconProps) {
  return (
    <svg {...baseProps} className={className}>
      <circle cx="6" cy="12" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="18" cy="12" r="1.4" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function TrashIcon({ className = "w-5 h-5" }: IconProps) {
  return (
    <svg {...baseProps} className={className}>
      <path d="M4.5 7h15M9.5 4h5M7 7l1 12.5a1.5 1.5 0 0 0 1.5 1.5h5a1.5 1.5 0 0 0 1.5-1.5L17 7" />
    </svg>
  );
}

export function ArrowRightIcon({ className = "w-6 h-6" }: IconProps) {
  return (
    <svg {...baseProps} strokeWidth={2.6} className={className}>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

export function PeopleIcon({ className = "w-5 h-5" }: IconProps) {
  return (
    <svg {...baseProps} className={className}>
      <circle cx="9" cy="8.5" r="3" />
      <path d="M3.5 19a5.5 5.5 0 0 1 11 0" />
      <circle cx="17" cy="9.5" r="2.2" />
      <path d="M15.8 14.3a4.3 4.3 0 0 1 4.7 4.2" />
    </svg>
  );
}

export function TextScanIcon({ className = "w-5 h-5" }: IconProps) {
  return (
    <svg {...baseProps} className={className}>
      <path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16" />
      <path d="M8 10h8M8 14h5" />
    </svg>
  );
}

export function ObstacleIcon({ className = "w-5 h-5" }: IconProps) {
  return (
    <svg {...baseProps} className={className}>
      <path d="M12 4l9 16H3L12 4z" />
      <path d="M12 10v4.2" />
      <circle cx="12" cy="17.2" r="0.8" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function CompassIcon({ className = "w-5 h-5" }: IconProps) {
  return (
    <svg {...baseProps} className={className}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M15.5 8.5l-2 5-5 2 2-5 5-2z" />
    </svg>
  );
}

export function MoneyIcon({ className = "w-5 h-5" }: IconProps) {
  return (
    <svg {...baseProps} className={className}>
      <rect x="2.5" y="6" width="19" height="12" rx="2.5" />
      <circle cx="12" cy="12" r="2.7" />
      <path d="M6.5 12h.01M17.5 12h.01" strokeWidth={3} />
    </svg>
  );
}

export function PillIcon({ className = "w-5 h-5" }: IconProps) {
  return (
    <svg {...baseProps} className={className}>
      <rect x="4.5" y="8" width="15" height="8" rx="4" transform="rotate(-40 12 12)" />
      <path d="M9.6 9.6l4.8 4.8" />
    </svg>
  );
}

export function PaletteIcon({ className = "w-5 h-5" }: IconProps) {
  return (
    <svg {...baseProps} className={className}>
      <path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.4 0 2.3-1 2.3-2.1 0-.6-.3-1.1-.7-1.5-.4-.4-.6-.9-.6-1.4 0-1.1.9-2 2-2h2.3a3.2 3.2 0 0 0 3.2-3.2C20.5 6.5 16.7 3.5 12 3.5z" />
      <circle cx="8.2" cy="10.2" r="1" fill="currentColor" stroke="none" />
      <circle cx="11.5" cy="7.8" r="1" fill="currentColor" stroke="none" />
      <circle cx="15.2" cy="9.2" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function WalkIcon({ className = "w-5 h-5" }: IconProps) {
  return (
    <svg {...baseProps} className={className}>
      <circle cx="13" cy="5" r="2" fill="currentColor" stroke="none" />
      <path d="M9 11l3-2.5 3.5 2.5 2.5 1.5" />
      <path d="M12 8.5l-1.2 5.5L14 17l1 4" />
      <path d="M10.8 14L8 18.5l-1.5 2" />
    </svg>
  );
}

export function FlashIcon({ className = "w-5 h-5" }: IconProps) {
  return (
    <svg {...baseProps} className={className}>
      <path d="M13 3L5.5 13h5.5l-1 8 8.5-10h-5.5l1-8z" />
    </svg>
  );
}

export function SosIcon({ className = "w-5 h-5" }: IconProps) {
  return (
    <svg {...baseProps} className={className}>
      <path d="M12 3.5l7.5 3.2v5.4c0 4.6-3.1 7.8-7.5 9.1-4.4-1.3-7.5-4.5-7.5-9.1V6.7L12 3.5z" />
      <path d="M12 8.5v4.5" />
      <circle cx="12" cy="16" r="0.9" fill="currentColor" stroke="none" />
    </svg>
  );
}
