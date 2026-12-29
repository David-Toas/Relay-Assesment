import type { Provider, RequestStatus, ServiceRequest, SessionUser } from "./types";

export const testAccounts = [
  { email: "admin@demo.local", password: "admin123!", role: "admin" },
  { email: "viewer@demo.local", password: "viewer123!", role: "viewer" },
] as const;

const customers = [
  "Olivia Chen", "Noah Williams", "Amelia Patel", "Liam Johnson", "Sophia Garcia",
  "Ethan Brown", "Isabella Davis", "Mason Wilson", "Mia Martinez", "Lucas Anderson",
  "Charlotte Taylor", "Benjamin Thomas", "Ava Moore", "Elijah Martin", "Harper Lee",
  "James Thompson", "Evelyn White", "Henry Harris", "Abigail Clark", "Alexander Lewis",
  "Emily Robinson", "Daniel Walker", "Ella Young", "Michael Allen", "Grace King",
  "Sebastian Wright", "Lily Scott", "Matthew Green", "Chloe Baker", "Jackson Adams",
  "Zoe Nelson", "Aiden Hill", "Nora Campbell", "Samuel Mitchell", "Aria Perez",
  "David Roberts", "Stella Turner", "Joseph Phillips", "Violet Parker", "Wyatt Evans",
];

const statuses: RequestStatus[] = [
  "Pending", "Accepted", "Completed", "Cancelled",
  "Pending", "Accepted", "Completed", "Cancelled",
  "Pending", "Accepted", "Completed", "Cancelled",
  "Pending", "Accepted", "Completed", "Cancelled",
  "Pending", "Accepted", "Completed", "Cancelled",
  "Pending", "Accepted", "Completed", "Cancelled",
  "Pending", "Accepted", "Completed", "Cancelled",
  "Pending", "Accepted", "Completed", "Cancelled",
  "Pending", "Accepted", "Completed", "Cancelled",
  "Pending", "Accepted", "Completed", "Cancelled",
];

const providers: Provider[] = [
  { id: "PR-201", name: "Marcus Reed", status: "En route", location: { lat: 30.2672, lng: -97.7431 }, updatedAt: new Date().toISOString() },
  { id: "PR-202", name: "Sofia Ramirez", status: "Available", location: { lat: 30.2849, lng: -97.7341 }, updatedAt: new Date().toISOString() },
  { id: "PR-203", name: "Evan Brooks", status: "Busy", location: { lat: 30.2528, lng: -97.7517 }, updatedAt: new Date().toISOString() },
  { id: "PR-204", name: "Priya Shah", status: "Available", location: { lat: 30.2764, lng: -97.7661 }, updatedAt: new Date().toISOString() },
  { id: "PR-205", name: "Theo Morgan", status: "En route", location: { lat: 30.2468, lng: -97.7282 }, updatedAt: new Date().toISOString() },
  { id: "PR-206", name: "Jade Kim", status: "Offline", location: { lat: 30.292, lng: -97.757 }, updatedAt: new Date(Date.now() - 9 * 60_000).toISOString() },
];

export const seedProviders = (): Provider[] => structuredClone(providers);

export const seedRequests = (): ServiceRequest[] => {
  const providerIds = providers.map((provider) => provider.id);
  const now = Date.now();
  return customers.map((customer, index) => {
    const created = new Date(now - (index + 2) * 19 * 60_000);
    const status = statuses[index];
    return {
      id: `SR-${1042 + index}`,
      customer,
      providerId: status === "Pending" || status === "Cancelled" ? null : providerIds[index % providerIds.length],
      status,
      createdAt: created.toISOString(),
      updatedAt: new Date(created.getTime() + (index % 7) * 3 * 60_000).toISOString(),
      pickup: { lat: 30.23 + (index % 9) * 0.008, lng: -97.79 + (index % 7) * 0.009 },
      destination: { lat: 30.25 + (index % 8) * 0.007, lng: -97.77 + (index % 6) * 0.008 },
    };
  });
};

export const users: SessionUser[] = [
  { id: "user-admin", name: "Avery Morgan", email: "admin@demo.local", role: "admin" },
  { id: "user-viewer", name: "Jordan Lee", email: "viewer@demo.local", role: "viewer" },
];
