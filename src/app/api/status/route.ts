import { NextRequest, NextResponse } from "next/server";
import { getGeminiModelName, isGeminiConfigured } from "@/lib/gemini";
import { checkRateLimit } from "@/lib/security";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const rateBlock = checkRateLimit(req, "status-get", 60, 60_000);
  if (rateBlock) return rateBlock;

  const configured = isGeminiConfigured();
  return NextResponse.json({
    geminiConfigured: configured,
    mode: configured ? "online" : "simulasi",
    model: getGeminiModelName(),
  });
}
