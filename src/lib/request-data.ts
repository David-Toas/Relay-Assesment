import type { RequestPage, RequestQuery, RequestStatus, ServiceRequest } from "./types";

export function queryRequests(requests: ServiceRequest[], query: RequestQuery): RequestPage {
  const search = query.search.trim().toLocaleLowerCase();
  const filtered = requests.filter((request) => {
    const matchesSearch = !search
      || [request.id, request.customer, request.providerId ?? ""].some((value) => value.toLocaleLowerCase().includes(search));
    return matchesSearch && (!query.status || request.status === query.status);
  });

  filtered.sort((a, b) => {
    const first = a[query.sortBy];
    const second = b[query.sortBy];
    const compared = String(first ?? "").localeCompare(String(second ?? ""), undefined, { numeric: true });
    return query.sortOrder === "asc" ? compared : -compared;
  });

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / query.pageSize));
  const page = Math.min(query.page, totalPages);
  const start = (page - 1) * query.pageSize;
  return {
    items: filtered.slice(start, start + query.pageSize),
    page,
    pageSize: query.pageSize,
    total,
    totalPages,
  };
}

export function parseRequestStatus(value: string): RequestStatus | "" | null {
  if (!value) return "";
  return ["Pending", "Accepted", "Completed", "Cancelled"].includes(value)
    ? value as RequestStatus
    : null;
}
