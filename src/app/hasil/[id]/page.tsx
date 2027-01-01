import React, { Suspense } from "react";
import type { Metadata } from "next";
import { ResultDetail } from "@/components/ResultDetail";

export const metadata: Metadata = {
  title: "Detail Hasil - TemanNetra",
};

export default async function ResultDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <Suspense
      fallback={
        <div className="min-h-dvh bg-white p-5">
          <div className="h-12 w-12 rounded-full bg-[#F8F9FA]" />
          <div className="mt-6 h-10 w-64 rounded-[18px] bg-[#F8F9FA]" />
        </div>
      }
    >
      <ResultDetail id={id} />
    </Suspense>
  );
}
