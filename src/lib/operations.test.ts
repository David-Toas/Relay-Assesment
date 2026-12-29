import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchJson } from "./client-api";
import { requestsToCsv } from "./csv";
import { acceptIncomingEvents } from "./live-events";
import { seedProviders, seedRequests, users } from "./seed";
import { cancelPendingRequest, getStore } from "./store";
import { queryRequests } from "./request-data";
import type { LiveEvent } from "./types";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("request list queries", () => {
  it("filters by status and customer, then returns the requested server page", () => {
    const requests = seedRequests();
    const result = queryRequests(requests, {
      page: 2,
      pageSize: 3,
      search: "patel",
      status: "",
      sortBy: "createdAt",
      sortOrder: "desc",
    });
    expect(result.total).toBe(1);
    expect(result.items.map((request) => request.customer)).toEqual(["Amelia Patel"]);

    const pending = queryRequests(requests, {
      page: 1,
      pageSize: 4,
      search: "",
      status: "Pending",
      sortBy: "id",
      sortOrder: "asc",
    });
    expect(pending.total).toBe(10);
    expect(pending.items).toHaveLength(4);
    expect(pending.items.every((request) => request.status === "Pending")).toBe(true);
  });

  it("searches assigned provider names as well as request and customer fields", () => {
    const result = queryRequests(seedRequests(), {
      page: 1,
      pageSize: 10,
      search: "marcus reed",
      status: "",
      sortBy: "id",
      sortOrder: "asc",
    }, seedProviders());

    expect(result.total).toBeGreaterThan(0);
    expect(result.items.every((request) => request.providerId === "PR-201")).toBe(true);
  });
});

describe("request CSV export", () => {
  it("quotes CSV values and protects spreadsheet formula cells", () => {
    const request = {
      ...seedRequests()[0],
      customer: '=HYPERLINK("https://example.test","Open, request")',
    };

    const csv = requestsToCsv([request], seedProviders());

    expect(csv.split("\r\n")[0]).toBe(
      '"Request ID","Customer","Assigned provider","Status","Created at","Last updated","Pickup latitude","Pickup longitude","Destination latitude","Destination longitude"',
    );
    expect(csv).toContain(`"'=HYPERLINK(""https://example.test"",""Open, request"")"`);
  });
});

describe("request cancellation authorization", () => {
  it("allows an admin to cancel a pending request and rejects viewer or invalid transitions", () => {
    getStore().requests = seedRequests();
    const cancelled = cancelPendingRequest("SR-1042", users[0]);
    expect(cancelled.status).toBe("Cancelled");
    expect(() => cancelPendingRequest("SR-1046", users[1])).toThrowError(expect.objectContaining({ status: 403 }));
    expect(() => cancelPendingRequest("SR-1043", users[0])).toThrowError(expect.objectContaining({ status: 409 }));
    expect(() => cancelPendingRequest("missing", users[0])).toThrowError(expect.objectContaining({ status: 404 }));
  });
});

describe("live event ordering", () => {
  it("ignores duplicate and outdated events while keeping newer state", () => {
    const event = (seq: number, eventId = `evt-${seq}`): LiveEvent => ({
      eventId,
      entityId: "PR-201",
      seq,
      timestamp: new Date(seq * 1000).toISOString(),
      type: "provider.location",
      payload: { location: { lat: 30 + seq, lng: -97 } },
    });
    const first = acceptIncomingEvents({ sequence: 0, seenEventIds: new Set() }, [event(2), event(1)]);
    expect(first.accepted.map((item) => item.seq)).toEqual([1, 2]);
    const later = acceptIncomingEvents(first.cursor, [event(2), event(1), event(3)]);
    expect(later.accepted.map((item) => item.seq)).toEqual([3]);
    expect(later.cursor.sequence).toBe(3);

    const reusedId = acceptIncomingEvents(later.cursor, [event(4, "evt-3")]);
    expect(reusedId.accepted).toEqual([]);
    expect(reusedId.cursor.sequence).toBe(3);
  });
});

describe("API error recovery", () => {
  it("surfaces a failed request and allows the caller to retry successfully", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: "Temporary outage" }), { status: 503 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ ready: true }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(fetchJson("/api/requests")).rejects.toMatchObject({ status: 503, message: "Temporary outage" });
    await expect(fetchJson<{ ready: boolean }>("/api/requests")).resolves.toEqual({ ready: true });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
