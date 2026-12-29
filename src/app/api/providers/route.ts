import { NextResponse } from "next/server";
import { requireUser } from "@/lib/http";
import { snapshotProviders } from "@/lib/store";

export async function GET() {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  return NextResponse.json({ providers: snapshotProviders() });
}
