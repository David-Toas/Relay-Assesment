import { seedProviders, seedRequests } from "./seed";
import type { LiveEvent, Provider, RequestStatus, ServiceRequest, SessionUser } from "./types";

interface SessionRecord {
  user: SessionUser;
  expiresAt: number;
}

interface OperationsStore {
  requests: ServiceRequest[];
  providers: Provider[];
  sessions: Map<string, SessionRecord>;
  events: LiveEvent[];
  seq: number;
  ticks: number;
}

const globalStore = globalThis as typeof globalThis & { __serviceOpsStore?: OperationsStore };

export function getStore(): OperationsStore {
  if (!globalStore.__serviceOpsStore) {
    globalStore.__serviceOpsStore = {
      requests: seedRequests(),
      providers: seedProviders(),
      sessions: new Map(),
      events: [],
      seq: 0,
      ticks: 0,
    };
  }
  return globalStore.__serviceOpsStore;
}

export function findRequest(id: string): ServiceRequest | undefined {
  return getStore().requests.find((request) => request.id === id);
}

export function cancelPendingRequest(id: string, user: SessionUser): ServiceRequest {
  if (user.role !== "admin") {
    throw new ApiError(403, "Only Operations Admins can cancel requests.");
  }
  const request = findRequest(id);
  if (!request) throw new ApiError(404, "Request not found.");
  if (request.status !== "Pending") {
    throw new ApiError(409, "Only pending requests can be cancelled.");
  }
  request.status = "Cancelled";
  request.updatedAt = new Date().toISOString();
  publishEvent("request.status", request.id, { requestStatus: request.status });
  return structuredClone(request);
}

export class ApiError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
    this.name = "ApiError";
  }
}

export function publishEvent(
  type: LiveEvent["type"],
  entityId: string,
  payload: LiveEvent["payload"],
): LiveEvent {
  const store = getStore();
  store.seq += 1;
  const event: LiveEvent = {
    eventId: `evt-${store.seq}`,
    entityId,
    seq: store.seq,
    timestamp: new Date().toISOString(),
    type,
    payload,
  };
  store.events.push(event);
  if (store.events.length > 200) store.events.shift();
  return event;
}

const coordinateSteps = [
  { lat: 0.0011, lng: -0.0007 },
  { lat: -0.0006, lng: 0.0012 },
  { lat: 0.0008, lng: 0.0005 },
  { lat: -0.001, lng: -0.0008 },
];

export function advanceSimulator(after: number): {
  events: LiveEvent[];
  providers: Provider[];
  resync: boolean;
  sequence: number;
} {
  const store = getStore();
  store.ticks += 1;
  const provider = store.providers[store.ticks % store.providers.length];
  if (provider.status !== "Offline") {
    const step = coordinateSteps[store.ticks % coordinateSteps.length];
    provider.location = {
      lat: Number((provider.location.lat + step.lat).toFixed(5)),
      lng: Number((provider.location.lng + step.lng).toFixed(5)),
    };
    provider.updatedAt = new Date().toISOString();
    publishEvent("provider.location", provider.id, {
      location: provider.location,
      providerStatus: provider.status,
    });
  }
  if (store.ticks % 5 === 0) {
    const request = store.requests.find((item) => item.status === "Pending")
      ?? store.requests.find((item) => item.status === "Accepted");
    if (request) {
      const requestStatus: RequestStatus = request.status === "Pending" ? "Accepted" : "Completed";
      request.status = requestStatus;
      request.updatedAt = new Date().toISOString();
      publishEvent("request.status", request.id, { requestStatus });
    }
  }

  const oldest = store.events[0]?.seq ?? store.seq + 1;
  const resync = after < oldest - 1;
  return {
    events: resync ? [] : store.events.filter((event) => event.seq > after),
    providers: structuredClone(store.providers),
    resync,
    sequence: store.seq,
  };
}

export function snapshotProviders(): Provider[] {
  return structuredClone(getStore().providers);
}

export function snapshotRequests(): ServiceRequest[] {
  return structuredClone(getStore().requests);
}
