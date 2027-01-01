import { NextResponse } from "next/server";
import { getGeminiModelName, isGeminiConfigured } from "@/lib/gemini";

export const runtime = "nodejs";

export async function GET() {
  const configured = isGeminiConfigured();
  return NextResponse.json({
    geminiConfigured: configured,
    mode: configured ? "online" : "simulasi",
    model: getGeminiModelName(),
  });
}
