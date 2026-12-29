export type RequestStatus = "Pending" | "Accepted" | "Completed" | "Cancelled";
export type ProviderStatus = "Available" | "En route" | "Busy" | "Offline";
export type UserRole = "admin" | "viewer";

export interface Coordinates {
  lat: number;
  lng: number;
}

export interface ServiceRequest {
  id: string;
  customer: string;
  providerId: string | null;
  status: RequestStatus;
  createdAt: string;
  updatedAt: string;
  pickup: Coordinates;
  destination: Coordinates;
}

export interface Provider {
  id: string;
  name: string;
  status: ProviderStatus;
  location: Coordinates;
  updatedAt: string;
}

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface LiveEvent {
  eventId: string;
  entityId: string;
  seq: number;
  timestamp: string;
  type: "provider.location" | "request.status";
  payload: {
    location?: Coordinates;
    providerStatus?: ProviderStatus;
    requestStatus?: RequestStatus;
  };
}

export interface RequestQuery {
  page: number;
  pageSize: number;
  search: string;
  status: RequestStatus | "";
  sortBy: "createdAt" | "updatedAt" | "id" | "customer" | "status";
  sortOrder: "asc" | "desc";
}

export interface RequestPage {
  items: ServiceRequest[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}
