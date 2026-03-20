import { NextRequest, NextResponse } from "next/server";
import { runIndefiniteWorkerTick } from "@/lib/indefinite-run-worker";

/** Run one tick of the indefinite worker. Call via cron (e.g. every 30–60s). */
export async function GET(req: NextRequest) {
  const auth = req.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;
  if (process.env.NODE_ENV === "production") {
    if (!cronSecret || auth !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  } else if (cronSecret && auth !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const result = await runIndefiniteWorkerTick();
  return NextResponse.json(result);
}

export async function POST(req: NextRequest) {
  return GET(req);
}
