import { cookies } from "next/headers";
import { randomUUID } from "node:crypto";
import { testAccounts, users } from "./seed";
import { getStore } from "./store";
import type { SessionUser } from "./types";

export const SESSION_COOKIE = "service_ops_session";
export const SESSION_TTL_SECONDS = 30 * 60;

export async function currentUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = getStore().sessions.get(token);
  if (!session) return null;
  if (session.expiresAt <= Date.now()) {
    getStore().sessions.delete(token);
    return null;
  }
  return session.user;
}

export function authenticate(email: string, password: string): { token: string; user: SessionUser } | null {
  const account = testAccounts.find((item) => item.email === email && item.password === password);
  if (!account) return null;
  const user = users.find((item) => item.email === account.email);
  if (!user) return null;
  const token = randomUUID();
  getStore().sessions.set(token, { user, expiresAt: Date.now() + SESSION_TTL_SECONDS * 1000 });
  return { token, user };
}

export async function invalidateSession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (token) getStore().sessions.delete(token);
}

export function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  const referer = request.headers.get("referer");
  const assertedOrigin = origin ?? referer;
  const expectedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim()
    ?? request.headers.get("host")
    ?? new URL(request.url).host;
  const forwardedProtocol = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const expectedProtocol = forwardedProtocol
    ? `${forwardedProtocol.replace(/:$/, "")}:`
    : new URL(request.url).protocol;
  if (!assertedOrigin) return false;
  try {
    const parsedOrigin = new URL(assertedOrigin);
    return parsedOrigin.host === expectedHost && parsedOrigin.protocol === expectedProtocol;
  } catch {
    return false;
  }
}
