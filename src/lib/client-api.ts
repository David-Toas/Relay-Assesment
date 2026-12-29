export class HttpError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
    this.name = "HttpError";
  }
}

export async function fetchJson<T>(input: RequestInfo | URL, init?: RequestInit): Promise<T> {
  const response = await fetch(input, { ...init, credentials: "same-origin" });
  const payload = await response.json() as T & { error?: string };
  if (!response.ok) {
    throw new HttpError(payload.error ?? `Request failed with status ${response.status}.`, response.status);
  }
  return payload;
}

export function sessionExpired(error: unknown): boolean {
  return error instanceof HttpError && error.status === 401;
}
