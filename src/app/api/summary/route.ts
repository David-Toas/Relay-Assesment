import { NextResponse } from "next/server";
import { requireUser } from "@/lib/http";
import { snapshotRequests } from "@/lib/store";

export async function GET() {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const requests = snapshotRequests();
  const counts = {
    Pending: 0,
    Accepted: 0,
    Completed: 0,
    Cancelled: 0,
  };
  requests.forEach((request) => { counts[request.status] += 1; });
  return NextResponse.json({ counts, total: requests.length });
}
