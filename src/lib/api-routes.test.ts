import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET as listRequests } from "../app/api/requests/route";
import { POST as cancelRequest } from "../app/api/requests/[id]/cancel/route";
import { seedRequests, users } from "./seed";
import { getStore } from "./store";

const sessionState = vi.hoisted(() => ({ token: "" }));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => name === "service_ops_session" && sessionState.token
      ? { value: sessionState.token }
      : undefined,
  }),
}));

function seedSession(userIndex: number) {
  const token = `test-session-${userIndex}`;
  sessionState.token = token;
  getStore().sessions.set(token, {
    user: users[userIndex],
    expiresAt: Date.now() + 60_000,
  });
}

function sameOriginRequest(url: string) {
  return new Request(url, {
    method: "POST",
    headers: { origin: "http://localhost" },
  });
}

describe("request API route handlers", () => {
  beforeEach(() => {
    sessionState.token = "";
    getStore().requests = seedRequests();
    getStore().sessions.clear();
  });

  it("enforces viewer cancellation permissions at the route", async () => {
    seedSession(1);
    const response = await cancelRequest(
      sameOriginRequest("http://localhost/api/requests/SR-1042/cancel"),
      { params: Promise.resolve({ id: "SR-1042" }) },
    );

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toMatchObject({
      error: "Only Operations Admins can cancel requests.",
    });
    expect(getStore().requests.find((request) => request.id === "SR-1042")?.status).toBe("Pending");
  });

  it("rejects cancellation of a non-pending request with 409", async () => {
    seedSession(0);
    const response = await cancelRequest(
      sameOriginRequest("http://localhost/api/requests/SR-1043/cancel"),
      { params: Promise.resolve({ id: "SR-1043" }) },
    );

    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toMatchObject({
      error: "Only pending requests can be cancelled.",
    });
    expect(getStore().requests.find((request) => request.id === "SR-1043")?.status).toBe("Accepted");
  });

  it("filters and paginates requests through the list route", async () => {
    seedSession(1);
    const response = await listRequests(new Request(
      "http://localhost/api/requests?status=Pending&search=Olivia&page=1&pageSize=5&sortBy=id&sortOrder=asc",
    ));
    const result = await response.json() as {
      items: Array<{ id: string; customer: string; status: string }>;
      page: number;
      pageSize: number;
      total: number;
      totalPages: number;
    };

    expect(response.status).toBe(200);
    expect(result).toMatchObject({ page: 1, pageSize: 5, total: 1, totalPages: 1 });
    expect(result.items).toHaveLength(1);
    expect(result.items[0]).toMatchObject({ id: "SR-1042", customer: "Olivia Chen", status: "Pending" });
  });

  it("finds requests by assigned provider name through the list route", async () => {
    seedSession(1);
    const response = await listRequests(new Request(
      "http://localhost/api/requests?search=Marcus%20Reed&page=1&pageSize=50",
    ));
    const result = await response.json() as {
      items: Array<{ providerId: string | null }>;
      total: number;
    };

    expect(response.status).toBe(200);
    expect(result.total).toBeGreaterThan(0);
    expect(result.items.every((item) => item.providerId === "PR-201")).toBe(true);
  });

  it("recovers from invalid list filters when retried with a valid query", async () => {
    seedSession(0);
    const invalidResponse = await listRequests(new Request(
      "http://localhost/api/requests?status=InProgress&page=1&pageSize=5",
    ));
    expect(invalidResponse.status).toBe(400);

    const retryResponse = await listRequests(new Request(
      "http://localhost/api/requests?status=Accepted&page=1&pageSize=5",
    ));
    const retryResult = await retryResponse.json() as {
      items: Array<{ status: string }>;
      total: number;
    };
    expect(retryResponse.status).toBe(200);
    expect(retryResult.total).toBe(10);
    expect(retryResult.items).toHaveLength(5);
    expect(retryResult.items.every((item) => item.status === "Accepted")).toBe(true);
  });
});
