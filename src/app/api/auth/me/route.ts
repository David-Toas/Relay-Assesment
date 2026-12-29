import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { currentUser, SESSION_COOKIE } from "@/lib/auth";

export async function GET() {
  const cookieStore = await cookies();
  const hadSessionCookie = Boolean(cookieStore.get(SESSION_COOKIE));
  const user = await currentUser();
  if (!user) {
    const error = hadSessionCookie ? "Your session has expired. Please sign in again." : "Please sign in to continue.";
    return NextResponse.json({ error }, { status: 401 });
  }
  return NextResponse.json({ user });
}
