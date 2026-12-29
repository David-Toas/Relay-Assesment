import { NextResponse } from "next/server";
import { requireUser } from "@/lib/http";
import { findRequest } from "@/lib/store";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const { id } = await context.params;
  const request = findRequest(id);
  if (!request) return NextResponse.json({ error: "Request not found." }, { status: 404 });
  return NextResponse.json({ request });
}
