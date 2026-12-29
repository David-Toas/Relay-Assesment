import { NextResponse } from "next/server";
import { requireUser } from "@/lib/http";
import { advanceSimulator } from "@/lib/store";

export async function GET(request: Request) {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const rawAfter = new URL(request.url).searchParams.get("after") ?? "0";
  const after = Number(rawAfter);
  if (!Number.isInteger(after) || after < 0) {
    return NextResponse.json({ error: "after must be a non-negative sequence number." }, { status: 400 });
  }
  return NextResponse.json(advanceSimulator(after));
}
