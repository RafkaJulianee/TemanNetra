"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  HistoryNavIcon,
  HomeNavIcon,
  ResultNavIcon,
  SettingsNavIcon,
} from "./BrandIcon";

interface NavItem {
  href: string;
  shortLabel: string;
  label: string;
  match: (pathname: string) => boolean;
  icon: React.ReactNode;
}

const NAV_ITEMS: NavItem[] = [
  {
    href: "/",
    shortLabel: "Beranda",
    label: "Beranda Asisten Suara",
    match: (p) => p === "/",
    icon: <HomeNavIcon className="w-6 h-6" />,
  },
  {
    href: "/riwayat",
    shortLabel: "Riwayat",
    label: "Riwayat Deteksi",
    match: (p) => p.startsWith("/riwayat"),
    icon: <HistoryNavIcon className="w-6 h-6" />,
  },
  {
    href: "/hasil/latest",
    shortLabel: "Hasil",
    label: "Detail Hasil Terakhir",
    match: (p) => p.startsWith("/hasil"),
    icon: <ResultNavIcon className="w-6 h-6" />,
  },
  {
    href: "/pengaturan",
    shortLabel: "Suara",
    label: "Pengaturan Suara dan Aksesibilitas",
    match: (p) => p.startsWith("/pengaturan"),
    icon: <SettingsNavIcon className="w-6 h-6" />,
  },
];

export function BottomNav() {
  const pathname = usePathname() || "/";

  return (
    <nav
      aria-label="Navigasi utama TemanNetra"
      className="fixed bottom-3 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-1.5rem)] max-w-[424px] pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-4 gap-1.5 rounded-[30px] bg-[#1A1A1A] p-2 shadow-[0_14px_34px_rgba(26,26,26,0.28)] border border-white/10">
        {NAV_ITEMS.map((item) => {
          const active = item.match(pathname);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-label={item.label}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-[60px] flex-col items-center justify-center gap-0.5 rounded-[22px] px-1 py-1.5 transition-colors duration-200 focus-visible:outline-white ${
                active
                  ? "bg-[#8B7BFF] text-[#1A1A1A]"
                  : "bg-transparent text-white hover:bg-white/12 active:bg-white/22"
              }`}
            >
              {item.icon}
              <span className="text-[11px] font-extrabold leading-none tracking-tight">
                {item.shortLabel}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
