import { NextResponse } from "next/server";
import { requireUser } from "@/lib/http";
import { parseRequestStatus, queryRequests } from "@/lib/request-data";
import { snapshotProviders, snapshotRequests } from "@/lib/store";
import type { RequestQuery } from "@/lib/types";

const sortFields: RequestQuery["sortBy"][] = ["createdAt", "updatedAt", "id", "customer", "status"];

export async function GET(request: Request) {
  const auth = await requireUser();
  if (auth.response) return auth.response;

  const params = new URL(request.url).searchParams;
  const page = Number(params.get("page") ?? "1");
  const pageSize = Number(params.get("pageSize") ?? "8");
  const sortBy = params.get("sortBy") ?? "createdAt";
  const sortOrder = params.get("sortOrder") ?? "desc";
  const statusValue = params.get("status") ?? "";
  const status = parseRequestStatus(statusValue);
  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 50) {
    return NextResponse.json({ error: "Page must be positive and pageSize must be between 1 and 50." }, { status: 400 });
  }
  if (!sortFields.includes(sortBy as RequestQuery["sortBy"]) || !["asc", "desc"].includes(sortOrder) || status === null) {
    return NextResponse.json({ error: "Invalid sort or status filter." }, { status: 400 });
  }
  const result = queryRequests(snapshotRequests(), {
    page,
    pageSize,
    search: (params.get("search") ?? "").slice(0, 100),
    status,
    sortBy: sortBy as RequestQuery["sortBy"],
    sortOrder: sortOrder as RequestQuery["sortOrder"],
  }, snapshotProviders());
  return NextResponse.json(result);
}
