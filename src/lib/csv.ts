import type { Provider, ServiceRequest } from "./types";

const headers = [
  "Request ID",
  "Customer",
  "Assigned provider",
  "Status",
  "Created at",
  "Last updated",
  "Pickup latitude",
  "Pickup longitude",
  "Destination latitude",
  "Destination longitude",
];

function csvCell(value: string | number): string {
  let text = String(value);
  if (typeof value === "string" && /^[\t\r\n ]*[=+\-@]/.test(text)) {
    text = `'${text}`;
  }
  return `"${text.replace(/"/g, '""')}"`;
}

export function requestsToCsv(requests: ServiceRequest[], providers: Provider[]): string {
  const providerNames = new Map(providers.map((provider) => [provider.id, provider.name]));
  const rows = requests.map((request) => [
    request.id,
    request.customer,
    request.providerId ? providerNames.get(request.providerId) ?? request.providerId : "",
    request.status,
    request.createdAt,
    request.updatedAt,
    request.pickup.lat,
    request.pickup.lng,
    request.destination.lat,
    request.destination.lng,
  ]);

  return [headers, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");
}
