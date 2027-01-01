"use client";

import React, { useEffect, useRef, useState } from "react";
import { CloseIcon, PhoneIcon } from "./BrandIcon";
import { ContactRecord } from "@/lib/types";

interface ContactModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: (contact: ContactRecord) => void;
  createFn: (input: {
    name: string;
    relation: string;
    phone: string;
    color: ContactRecord["color"];
  }) => Promise<ContactRecord>;
}

const COLOR_OPTIONS: { value: ContactRecord["color"]; label: string; bg: string }[] = [
  { value: "lavender", label: "Ungu", bg: "bg-[#8B7BFF]" },
  { value: "sky", label: "Biru", bg: "bg-[#68C5FF]" },
  { value: "amber", label: "Kuning", bg: "bg-[#FFC857]" },
  { value: "magenta", label: "Merah Muda", bg: "bg-[#F071F5]" },
];

export function ContactModal({ open, onClose, onCreated, createFn }: ContactModalProps) {
  const [name, setName] = useState("");
  const [relation, setRelation] = useState("Keluarga");
  const [phone, setPhone] = useState("");
  const [color, setColor] = useState<ContactRecord["color"]>("lavender");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    const t = window.setTimeout(() => nameRef.current?.focus(), 60);
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("keydown", handleKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError("Masukkan nama kontak keluarga.");
      return;
    }
    if (!phone.trim()) {
      setError("Masukkan nomor telepon yang bisa dihubungi.");
      return;
    }

    setSubmitting(true);
    try {
      const created = await createFn({
        name: name.trim(),
        relation: relation.trim() || "Keluarga",
        phone: phone.trim(),
        color,
      });
      setName("");
      setRelation("Keluarga");
      setPhone("");
      setColor("lavender");
      onCreated(created);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan kontak.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1A1A1A]/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="contact-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[420px] rounded-[28px] bg-white p-6 text-[#1A1A1A] shadow-[0_24px_60px_rgba(26,26,26,0.28)]">
        <div className="flex items-center justify-between gap-3 mb-5">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#EBE8FF] text-[#614FE0]">
              <PhoneIcon className="w-5 h-5" />
            </span>
            <h2 id="contact-modal-title" className="text-xl font-extrabold tracking-tight">
              Tambah Kontak Darurat
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup jendela tambah kontak"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-[#F8F9FA] text-[#1A1A1A] hover:bg-[#E5E7EB] active:scale-95 transition"
          >
            <CloseIcon className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="contact-name" className="block text-sm font-bold text-[#1A1A1A] mb-1.5">
              Nama Kontak
            </label>
            <input
              ref={nameRef}
              id="contact-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Ibu, Kakak, atau Pendamping"
              className="w-full min-h-[48px] rounded-[18px] border-2 border-[#1A1A1A]/15 bg-[#F8F9FA] px-4 text-base font-medium text-[#1A1A1A] placeholder:text-[#52525B] focus:border-[#614FE0] focus:bg-white focus:outline-none"
              autoComplete="name"
            />
          </div>

          <div>
            <label htmlFor="contact-relation" className="block text-sm font-bold text-[#1A1A1A] mb-1.5">
              Hubungan
            </label>
            <input
              id="contact-relation"
              type="text"
              value={relation}
              onChange={(e) => setRelation(e.target.value)}
              placeholder="Keluarga, Sahabat, atau Dokter"
              className="w-full min-h-[48px] rounded-[18px] border-2 border-[#1A1A1A]/15 bg-[#F8F9FA] px-4 text-base font-medium text-[#1A1A1A] placeholder:text-[#52525B] focus:border-[#614FE0] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="contact-phone" className="block text-sm font-bold text-[#1A1A1A] mb-1.5">
              Nomor Telepon
            </label>
            <input
              id="contact-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="08xxxxxxxxxx"
              className="w-full min-h-[48px] rounded-[18px] border-2 border-[#1A1A1A]/15 bg-[#F8F9FA] px-4 text-base font-medium text-[#1A1A1A] placeholder:text-[#52525B] focus:border-[#614FE0] focus:bg-white focus:outline-none"
              autoComplete="tel"
            />
          </div>

          <fieldset>
            <legend className="text-sm font-bold text-[#1A1A1A] mb-2">Warna Avatar</legend>
            <div className="flex items-center gap-3">
              {COLOR_OPTIONS.map((opt) => {
                const selected = color === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setColor(opt.value)}
                    aria-label={`Pilih warna ${opt.label}`}
                    aria-pressed={selected}
                    className={`flex h-11 w-11 items-center justify-center rounded-full ${opt.bg} transition ${
                      selected ? "ring-3 ring-[#1A1A1A] ring-offset-2" : "opacity-80 hover:opacity-100"
                    }`}
                  >
                    <span className="sr-only">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          {error ? (
            <p
              role="alert"
              className="rounded-[16px] bg-[#FEE2E2] px-4 py-3 text-sm font-semibold text-[#7F1D1D]"
            >
              {error}
            </p>
          ) : null}

          <div className="flex items-center gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 min-h-[50px] rounded-full bg-[#F8F9FA] px-5 text-base font-bold text-[#1A1A1A] hover:bg-[#E5E7EB] transition"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 min-h-[50px] rounded-full bg-[#1A1A1A] px-5 text-base font-bold text-white hover:bg-[#333333] disabled:opacity-60 transition"
            >
              {submitting ? "Menyimpan..." : "Simpan Kontak"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
