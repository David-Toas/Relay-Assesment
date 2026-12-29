import { NextResponse } from "next/server";
import { requireUser } from "@/lib/http";
import { sameOrigin } from "@/lib/auth";
import { cancelPendingRequest } from "@/lib/store";
import { errorResponse } from "@/lib/http";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(request)) {
    return NextResponse.json({ error: "Cross-origin request rejected." }, { status: 403 });
  }
  const auth = await requireUser();
  if (auth.response) return auth.response;
  const { id } = await context.params;
  try {
    return NextResponse.json({ request: cancelPendingRequest(id, auth.user) });
  } catch (error) {
    return errorResponse(error);
  }
}
