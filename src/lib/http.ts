import { NextResponse } from "next/server";
import { currentUser } from "./auth";
import { ApiError } from "./store";

export async function requireUser() {
  const user = await currentUser();
  if (!user) {
    return {
      user: null,
      response: NextResponse.json({ error: "Your session has expired. Please sign in again." }, { status: 401 }),
    };
  }
  return { user, response: null };
}

export function errorResponse(error: unknown) {
  if (error instanceof ApiError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  console.error("Unexpected mock API error:", error);
  return NextResponse.json({ error: "An unexpected server error occurred." }, { status: 500 });
}
