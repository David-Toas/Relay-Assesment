"use client";

import {
  type ColumnDef,
  flexRender,
  getCoreRowModel,
  type SortingState,
  useReactTable,
} from "@tanstack/react-table";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  ArrowDown,
  ArrowDownUp,
  ArrowRight,
  ArrowUp,
  Bell,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Clock3,
  Download,
  Filter,
  LogOut,
  MapPin,
  PackageCheck,
  Radio,
  RefreshCw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Truck,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fetchJson, sessionExpired } from "@/lib/client-api";
import { requestsToCsv } from "@/lib/csv";
import { acceptIncomingEvents, type EventCursor } from "@/lib/live-events";
import { ProviderMap } from "./provider-map";
import type {
  LiveEvent,
  Provider,
  RequestPage,
  RequestStatus,
  ServiceRequest,
  SessionUser,
} from "@/lib/types";

interface SessionResponse {
  user: SessionUser;
}
interface SummaryResponse {
  counts: Record<RequestStatus, number>;
  total: number;
}
interface ProvidersResponse {
  providers: Provider[];
}
interface DetailResponse {
  request: ServiceRequest;
}
interface EventsResponse {
  events: LiveEvent[];
  providers: Provider[];
  resync: boolean;
  sequence: number;
}

const requestStatusList: (RequestStatus | "All statuses")[] = [
  "All statuses",
  "Pending",
  "Accepted",
  "Completed",
  "Cancelled",
];
const statusClass: Record<RequestStatus, string> = {
  Pending: "status-pending",
  Accepted: "status-accepted",
  Completed: "status-completed",
  Cancelled: "status-cancelled",
};

function formatTime(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

function formatAgo(value: string, now: number) {
  const minutes = Math.max(
    0,
    Math.floor((now - new Date(value).getTime()) / 60_000),
  );
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  return `${Math.floor(minutes / 60)}h ago`;
}

function StatusBadge({ status }: { status: RequestStatus }) {
  return (
    <span className={`status-badge ${statusClass[status]}`}>
      <span />
      {status}
    </span>
  );
}

function ProviderStatusBadge({ status }: { status: Provider["status"] }) {
  const className =
    status === "Available"
      ? "provider-available"
      : status === "En route"
        ? "provider-route"
        : status === "Busy"
          ? "provider-busy"
          : "provider-offline";
  return (
    <span className={`provider-status ${className}`}>
      <span />
      {status}
    </span>
  );
}

export default function DashboardPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(8);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    RequestStatus | "All statuses"
  >("All statuses");
  const [sorting, setSorting] = useState<SortingState>([
    { id: "createdAt", desc: true },
  ]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [actionError, setActionError] = useState("");
  const [connection, setConnection] = useState<
    "connecting" | "live" | "reconnecting" | "offline"
  >("connecting");
  const [clock, setClock] = useState(0);
  const [toast, setToast] = useState("");
  const cursorRef = useRef<EventCursor>({
    sequence: 0,
    seenEventIds: new Set(),
  });

  const sessionQuery = useQuery({
    queryKey: ["session"],
    queryFn: () => fetchJson<SessionResponse>("/api/auth/me"),
    retry: false,
  });
  const user = sessionQuery.data?.user;
  const isAdmin = user?.role === "admin";
  const sortBy = sorting[0]?.id ?? "createdAt";
  const sortOrder = sorting[0]?.desc === false ? "asc" : "desc";
  const requestQuery = useQuery({
    queryKey: [
      "requests",
      currentPage,
      pageSize,
      search,
      statusFilter,
      sortBy,
      sortOrder,
    ],
    queryFn: () => {
      const params = new URLSearchParams({
        page: String(currentPage),
        pageSize: String(pageSize),
        search,
        status: statusFilter === "All statuses" ? "" : statusFilter,
        sortBy,
        sortOrder,
      });
      return fetchJson<RequestPage>(`/api/requests?${params}`);
    },
    enabled: Boolean(user),
  });
  const summaryQuery = useQuery({
    queryKey: ["summary"],
    queryFn: () => fetchJson<SummaryResponse>("/api/summary"),
    enabled: Boolean(user),
    refetchInterval: 15_000,
  });
  const providersQuery = useQuery({
    queryKey: ["providers"],
    queryFn: () => fetchJson<ProvidersResponse>("/api/providers"),
    enabled: Boolean(user),
  });
  const detailQuery = useQuery({
    queryKey: ["request", selectedId],
    queryFn: () => fetchJson<DetailResponse>(`/api/requests/${selectedId}`),
    enabled: Boolean(selectedId && user),
  });
  const providerNames = useMemo(
    () =>
      new Map(
        (providersQuery.data?.providers ?? []).map((provider) => [
          provider.id,
          provider.name,
        ]),
      ),
    [providersQuery.data],
  );

  const signOut = useMutation({
    mutationFn: () =>
      fetchJson<{ success: boolean }>("/api/auth/logout", { method: "POST" }),
    onSettled: async () => {
      await queryClient.clear();
      router.replace("/?expired=1");
    },
  });
  const cancelRequest = useMutation({
    mutationFn: (id: string) =>
      fetchJson<DetailResponse>(`/api/requests/${id}/cancel`, {
        method: "POST",
      }),
    onSuccess: async (result) => {
      setConfirmCancel(false);
      setActionError("");
      queryClient.setQueryData(["request", result.request.id], result);
      setToast(`${result.request.id} was cancelled successfully.`);
      window.setTimeout(() => setToast(""), 3800);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["requests"] }),
        queryClient.invalidateQueries({ queryKey: ["summary"] }),
      ]);
    },
    onError: (error) =>
      setActionError(
        error instanceof Error
          ? error.message
          : "The request could not be cancelled.",
      ),
  });
  const exportRequests = useMutation({
    mutationFn: async () => {
      const params = new URLSearchParams({
        page: "1",
        pageSize: "50",
        search: searchInput.trim(),
        status: statusFilter === "All statuses" ? "" : statusFilter,
        sortBy,
        sortOrder,
      });
      const requests: ServiceRequest[] = [];
      let totalPages = 1;
      for (let page = 1; page <= totalPages; page += 1) {
        params.set("page", String(page));
        const result = await fetchJson<RequestPage>(`/api/requests?${params}`);
        requests.push(...result.items);
        totalPages = result.totalPages;
      }
      const { providers } =
        await fetchJson<ProvidersResponse>("/api/providers");
      return requestsToCsv(requests, providers);
    },
    onSuccess: (csv) => {
      const url = URL.createObjectURL(
        new Blob([csv], { type: "text/csv;charset=utf-8" }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = `relay-requests-${new Date().toISOString().slice(0, 10)}.csv`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setToast("Request CSV exported.");
      window.setTimeout(() => setToast(""), 3800);
    },
    onError: (error) => {
      setToast(
        error instanceof Error
          ? `CSV export failed: ${error.message}`
          : "CSV export failed.",
      );
    },
  });

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setCurrentPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);
  useEffect(() => {
    const initialClock = window.setTimeout(() => setClock(Date.now()), 0);
    const timer = window.setInterval(() => setClock(Date.now()), 12_000);
    return () => {
      window.clearTimeout(initialClock);
      window.clearInterval(timer);
    };
  }, []);

  const syncLiveData = useCallback(async () => {
    if (!navigator.onLine) {
      setConnection("offline");
      return;
    }
    try {
      const response = await fetchJson<EventsResponse>(
        `/api/events?after=${cursorRef.current.sequence}`,
      );
      if (response.resync) {
        cursorRef.current = {
          sequence: response.sequence,
          seenEventIds: new Set(),
        };
        queryClient.setQueryData<ProvidersResponse>(["providers"], {
          providers: response.providers,
        });
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ["requests"] }),
          queryClient.invalidateQueries({ queryKey: ["summary"] }),
        ]);
      } else {
        const previousSequence = cursorRef.current.sequence;
        const result = acceptIncomingEvents(cursorRef.current, response.events);
        cursorRef.current = {
          ...result.cursor,
          sequence: Math.max(result.cursor.sequence, response.sequence),
        };
        if (response.sequence >= previousSequence) {
          queryClient.setQueryData<ProvidersResponse>(
            ["providers"],
            (current) => {
              if (!current) return { providers: response.providers };
              const currentById = new Map(
                current.providers.map((provider) => [provider.id, provider]),
              );
              return {
                providers: response.providers.map((provider) => {
                  const existing = currentById.get(provider.id);
                  return existing &&
                    new Date(existing.updatedAt).getTime() >
                      new Date(provider.updatedAt).getTime()
                    ? existing
                    : provider;
                }),
              };
            },
          );
        }
        if (result.accepted.some((event) => event.type === "request.status")) {
          await Promise.all([
            queryClient.invalidateQueries({ queryKey: ["requests"] }),
            queryClient.invalidateQueries({ queryKey: ["summary"] }),
          ]);
        }
      }
      setConnection("live");
    } catch (error) {
      if (sessionExpired(error)) {
        await queryClient.clear();
        router.replace("/");
      } else {
        setConnection("reconnecting");
      }
    }
  }, [queryClient, router]);

  useEffect(() => {
    if (!user) return;
    void syncLiveData();
    const timer = window.setInterval(() => void syncLiveData(), 4_000);
    const onOffline = () => setConnection("offline");
    const onOnline = () => {
      setConnection("reconnecting");
      void syncLiveData();
    };
    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
    };
  }, [syncLiveData, user]);

  useEffect(() => {
    if (sessionExpired(sessionQuery.error)) router.replace("/?expired=1");
  }, [router, sessionQuery.error]);
  useEffect(() => {
    if (selectedId && detailQuery.error && sessionExpired(detailQuery.error))
      router.replace("/?expired=1");
  }, [detailQuery.error, router, selectedId]);

  const closeDetails = useCallback(() => {
    setSelectedId(null);
    setConfirmCancel(false);
    setActionError("");
  }, []);
  useEffect(() => {
    if (!selectedId) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") closeDetails();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [closeDetails, selectedId]);

  const columns = useMemo<ColumnDef<ServiceRequest>[]>(
    () => [
      {
        accessorKey: "id",
        header: "Request ID",
        cell: (info) => (
          <span className="request-id">{info.getValue<string>()}</span>
        ),
      },
      {
        accessorKey: "customer",
        header: "Customer",
        cell: (info) => (
          <div className="customer-cell">
            <span className="customer-avatar">
              {info
                .getValue<string>()
                .split(" ")
                .map((part) => part[0])
                .join("")}
            </span>
            <span>{info.getValue<string>()}</span>
          </div>
        ),
      },
      {
        accessorKey: "providerId",
        header: "Assigned provider",
        enableSorting: false,
        cell: (info) => {
          const providerId = info.getValue<string | null>();
          return providerId ? (
            <span
              className="assigned-provider"
              title={`Provider ID: ${providerId}`}
            >
              <span className="mini-provider-dot" />{" "}
              {providerNames.get(providerId) ?? providerId}
            </span>
          ) : (
            <span className="unassigned">Unassigned</span>
          );
        },
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: (info) => <StatusBadge status={info.getValue<RequestStatus>()} />,
      },
      {
        accessorKey: "createdAt",
        header: "Created",
        cell: (info) => (
          <span className="date-cell">
            {formatTime(info.getValue<string>())}
          </span>
        ),
      },
      {
        accessorKey: "updatedAt",
        header: "Last updated",
        cell: (info) => (
          <span className="date-cell">
            {formatAgo(info.getValue<string>(), clock)}
          </span>
        ),
      },
      {
        id: "open",
        header: "",
        enableSorting: false,
        cell: ({ row }) => (
          <button
            className="row-open"
            type="button"
            aria-label={`View ${row.original.id}`}
            onClick={() => {
              setSelectedId(row.original.id);
              setConfirmCancel(false);
              setActionError("");
            }}
          >
            <ArrowRight size={16} />
          </button>
        ),
      },
    ],
    [clock, providerNames],
  );

  // TanStack Table's stateful instance is intentionally not compiler-memoized.
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: requestQuery.data?.items ?? [],
    columns,
    getCoreRowModel: getCoreRowModel(),
    manualPagination: true,
    manualSorting: true,
    pageCount: requestQuery.data?.totalPages ?? 0,
    state: { sorting },
    onSortingChange: (updater) => {
      setSorting((current) =>
        typeof updater === "function" ? updater(current) : updater,
      );
      setCurrentPage(1);
    },
  });

  if (sessionQuery.isPending) {
    return (
      <main className="dashboard-loading">
        <div className="loading-mark">
          <Radio size={21} />
        </div>
        <p>Connecting to operations…</p>
      </main>
    );
  }
  if (!user) {
    return (
      <main className="dashboard-loading">
        <div className="loading-mark">
          <Radio size={21} />
        </div>
        <p>Returning to sign in…</p>
      </main>
    );
  }

  const counts = summaryQuery.data?.counts;
  const providers = providersQuery.data?.providers ?? [];
  const latestLocationUpdate = providers.reduce(
    (latest, provider) =>
      Math.max(latest, new Date(provider.updatedAt).getTime()),
    0,
  );
  const selectedRequest = detailQuery.data?.request;
  const totalPages = requestQuery.data?.totalPages ?? 1;
  const visiblePage = requestQuery.data?.page ?? currentPage;
  const totalRequests = requestQuery.data?.total ?? 0;
  const connectionText =
    connection === "live"
      ? "Live updates active"
      : connection === "offline"
        ? "Connection lost"
        : connection === "reconnecting"
          ? "Reconnecting…"
          : "Connecting…";
  const selectedProvider = selectedRequest?.providerId
    ? providers.find((provider) => provider.id === selectedRequest.providerId)
    : undefined;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand sidebar-brand" href="/dashboard">
          <span className="brand-mark">
            <Radio size={18} />
          </span>{" "}
          relay<span className="brand-dot">.</span>
        </a>
        <div className="workspace-label">WORKSPACE</div>
        <button className="workspace-switch" type="button">
          <span className="workspace-icon">N</span>
          <span>
            <strong>Northstar Services</strong>
            <small>Operations team</small>
          </span>
          <ChevronDown size={15} />
        </button>
        <div className="nav-section">OPERATIONS</div>
        <nav className="sidebar-nav" aria-label="Main navigation">
          <a className="nav-link active" href="/dashboard">
            <Activity size={17} /> Overview <span className="nav-active-mark" />
          </a>
          <button
            className="nav-link"
            type="button"
            onClick={() =>
              document
                .getElementById("requests-section")
                ?.scrollIntoView({ behavior: "smooth" })
            }
          >
            <PackageCheck size={17} /> Requests{" "}
            <span className="nav-count">{counts?.Pending ?? "—"}</span>
          </button>
          <button
            className="nav-link"
            type="button"
            onClick={() =>
              document
                .getElementById("providers-section")
                ?.scrollIntoView({ behavior: "smooth" })
            }
          >
            <Truck size={17} /> Providers
          </button>
        </nav>
        <div className="sidebar-bottom">
          <div className="help-card">
            <div className="help-icon">
              <CircleHelp size={17} />
            </div>
            <strong>Need a hand?</strong>
            <p>Get help with your operations dashboard.</p>
            <button
              type="button"
              onClick={() =>
                setToast("This demo has no external support channel.")
              }
            >
              Visit help center <ArrowRight size={13} />
            </button>
          </div>
          <div className="sidebar-user">
            <span className={`user-avatar ${isAdmin ? "user-admin" : ""}`}>
              {user.name
                .split(" ")
                .map((part) => part[0])
                .join("")}
            </span>
            <span className="user-meta">
              <strong>{user.name}</strong>
              <small>{isAdmin ? "Operations Admin" : "Read-only Viewer"}</small>
            </span>
            <button
              type="button"
              aria-label="Sign out"
              title="Sign out"
              onClick={() => signOut.mutate()}
              disabled={signOut.isPending}
            >
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumbs">
            <span>Operations</span>
            <ChevronRight size={14} />
            <strong>Overview</strong>
          </div>
          <div className="topbar-actions">
            <div className={`connection-pill connection-${connection}`}>
              <span className="connection-indicator" />
              {connectionText}
            </div>
            <button
              type="button"
              className="icon-button notification-button"
              aria-label="Notifications"
              onClick={() => setToast("You’re all caught up.")}
            >
              <Bell size={18} />
              <i />
            </button>
            <span className="topbar-divider" />
            <span
              className={`user-avatar top-user ${isAdmin ? "user-admin" : ""}`}
            >
              {user.name
                .split(" ")
                .map((part) => part[0])
                .join("")}
            </span>
          </div>
        </header>

        <div className="dashboard-container">
          <section className="welcome-row">
            <div>
              <p className="section-kicker">
                {clock
                  ? new Intl.DateTimeFormat("en-US", {
                      weekday: "long",
                      month: "long",
                      day: "numeric",
                      year: "numeric",
                    }).format(clock)
                  : "CURRENT DATE"}{" "}
                <span className="welcome-dot" /> LIVE OPERATIONS
              </p>
              <h1>
                Good morning, {user.name.split(" ")[0]}{" "}
                <span className="wave">✳</span>
              </h1>
              <p className="welcome-sub">
                Here’s what’s happening across your service network today.
              </p>
            </div>
            <button
              className="outline-button"
              type="button"
              onClick={() => {
                void Promise.all([
                  summaryQuery.refetch(),
                  requestQuery.refetch(),
                  providersQuery.refetch(),
                ]);
              }}
            >
              <RefreshCw size={15} /> Refresh data
            </button>
          </section>

          <section className="metric-grid" aria-label="Request summary">
            <article className="metric-card metric-pending">
              <div className="metric-top">
                <span>Pending requests</span>
                <span className="metric-icon">
                  <Clock3 size={17} />
                </span>
              </div>
              <div className="metric-value">
                {summaryQuery.isError ? "—" : (counts?.Pending ?? "…")}
              </div>
              <div className="metric-caption">
                <span className="metric-live-dot" /> Awaiting provider
                assignment{" "}
                <span className="metric-arrow">
                  <ArrowRight size={14} />
                </span>
              </div>
            </article>
            <article className="metric-card metric-accepted">
              <div className="metric-top">
                <span>In progress</span>
                <span className="metric-icon">
                  <Activity size={17} />
                </span>
              </div>
              <div className="metric-value">
                {summaryQuery.isError ? "—" : (counts?.Accepted ?? "…")}
              </div>
              <div className="metric-caption">
                <span className="metric-caption-dot blue" /> Accepted and
                underway{" "}
                <span className="metric-arrow">
                  <ArrowRight size={14} />
                </span>
              </div>
            </article>
            <article className="metric-card metric-completed">
              <div className="metric-top">
                <span>Completed</span>
                <span className="metric-icon">
                  <Check size={18} />
                </span>
              </div>
              <div className="metric-value">
                {summaryQuery.isError ? "—" : (counts?.Completed ?? "…")}
              </div>
              <div className="metric-caption">
                <span className="metric-caption-dot green" /> Service requests
                complete{" "}
                <span className="metric-arrow">
                  <ArrowRight size={14} />
                </span>
              </div>
            </article>
            <article className="metric-card metric-cancelled">
              <div className="metric-top">
                <span>Cancelled</span>
                <span className="metric-icon">
                  <X size={17} />
                </span>
              </div>
              <div className="metric-value">
                {summaryQuery.isError ? "—" : (counts?.Cancelled ?? "…")}
              </div>
              <div className="metric-caption">
                <span className="metric-caption-dot gray" /> Across all service
                requests{" "}
                <span className="metric-arrow">
                  <ArrowRight size={14} />
                </span>
              </div>
            </article>
          </section>
          {summaryQuery.isError && (
            <div className="inline-error" role="alert">
              Summary data couldn’t be loaded.{" "}
              <button type="button" onClick={() => summaryQuery.refetch()}>
                Try again
              </button>
            </div>
          )}

          <section className="operations-grid">
            <article className="panel map-panel" id="providers-section">
              <div className="panel-heading">
                <div>
                  <p className="panel-eyebrow">FIELD NETWORK</p>
                  <h2>Provider locations</h2>
                </div>
                <button
                  className="subtle-button"
                  type="button"
                  onClick={() => void providersQuery.refetch()}
                  aria-label="Refresh provider locations"
                >
                  <RefreshCw size={15} />
                </button>
              </div>
              <div className="map-subheading">
                <span>
                  <span className="map-live-dot" /> {providers.length} providers
                  on the map
                </span>
                <span className="map-updated">
                  Updated{" "}
                  {latestLocationUpdate
                    ? formatAgo(
                        new Date(latestLocationUpdate).toISOString(),
                        clock,
                      )
                    : "—"}
                </span>
              </div>
              {providersQuery.isError ? (
                <div className="panel-state">
                  <p>Provider locations couldn’t be loaded.</p>
                  <button
                    className="outline-button"
                    type="button"
                    onClick={() => providersQuery.refetch()}
                  >
                    Retry
                  </button>
                </div>
              ) : (
                <ProviderMap
                  providers={providers}
                  now={clock}
                  onProviderSelect={(provider) =>
                    setToast(
                      `${provider.name} · ${provider.status} · ${provider.location.lat.toFixed(4)}, ${provider.location.lng.toFixed(4)}`,
                    )
                  }
                />
              )}
              <div className="provider-strip">
                {providers.slice(0, 4).map((provider) => (
                  <div className="provider-chip" key={provider.id}>
                    <span
                      className={`provider-avatar avatar-${provider.status.toLowerCase().replace(" ", "-")}`}
                    >
                      {provider.name
                        .split(" ")
                        .map((part) => part[0])
                        .join("")}
                    </span>
                    <span className="provider-chip-name">
                      {provider.name.split(" ")[0]}
                    </span>
                    <span
                      className={`provider-mini-status mini-${provider.status.toLowerCase().replace(" ", "-")}`}
                      title={provider.status}
                    />
                  </div>
                ))}
                <span className="provider-more">
                  +{Math.max(0, providers.length - 4)} more
                </span>
              </div>
            </article>

            <article className="panel activity-panel">
              <div className="panel-heading">
                <div>
                  <p className="panel-eyebrow">NETWORK PULSE</p>
                  <h2>Live activity</h2>
                </div>
                <span
                  className={`activity-live ${connection === "live" ? "" : "activity-muted"}`}
                >
                  <i />{" "}
                  {connection === "live"
                    ? "LIVE"
                    : connection === "offline"
                      ? "OFFLINE"
                      : "SYNCING"}
                </span>
              </div>
              <div className="activity-feed">
                <div className="activity-item">
                  <span className="activity-icon activity-icon-blue">
                    <Truck size={15} />
                  </span>
                  <div>
                    <p>
                      <strong>
                        {providers.find(
                          (provider) => provider.status === "En route",
                        )?.name ?? "Provider"}{" "}
                        is en route
                      </strong>
                    </p>
                    <small>Provider location synced</small>
                  </div>
                  <time>Now</time>
                </div>
                <div className="activity-item">
                  <span className="activity-icon activity-icon-green">
                    <PackageCheck size={15} />
                  </span>
                  <div>
                    <p>
                      <strong>
                        {counts?.Completed ?? 0} requests completed
                      </strong>
                    </p>
                    <small>Across the service network</small>
                  </div>
                  <time>Today</time>
                </div>
                <div className="activity-item">
                  <span className="activity-icon activity-icon-amber">
                    <Clock3 size={15} />
                  </span>
                  <div>
                    <p>
                      <strong>
                        {counts?.Pending ?? 0} awaiting assignment
                      </strong>
                    </p>
                    <small>Pending provider confirmation</small>
                  </div>
                  <time>Now</time>
                </div>
                <div className="activity-item">
                  <span className="activity-icon activity-icon-violet">
                    <Radio size={15} />
                  </span>
                  <div>
                    <p>
                      <strong>
                        {
                          providers.filter(
                            (provider) => provider.status !== "Offline",
                          ).length
                        }{" "}
                        providers connected
                      </strong>
                    </p>
                    <small>Location stream operational</small>
                  </div>
                  <time>Live</time>
                </div>
              </div>
              <div className="activity-footer">
                <span className="connection-indicator" /> {connectionText}
                <span className="activity-seq">
                  · event #{cursorRef.current.sequence}
                </span>
              </div>
            </article>
          </section>

          <section className="panel requests-panel" id="requests-section">
            <div className="requests-heading">
              <div>
                <p className="panel-eyebrow">SERVICE QUEUE</p>
                <h2>
                  Service requests{" "}
                  <span className="request-total">
                    {requestQuery.isError ? "—" : totalRequests}
                  </span>
                </h2>
              </div>
              <button
                className="outline-button export-button"
                type="button"
                onClick={() => exportRequests.mutate()}
                disabled={exportRequests.isPending}
              >
                <Download size={17} />{" "}
                {exportRequests.isPending ? "Preparing CSV…" : "Export CSV"}
              </button>
            </div>
            <div className="table-toolbar">
              <label className="search-control">
                <Search size={16} />
                <input
                  type="search"
                  placeholder="Search request, customer, provider..."
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  aria-label="Search requests"
                />
                {searchInput && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => setSearchInput("")}
                  >
                    <X size={14} />
                  </button>
                )}
                <kbd>⌘ K</kbd>
              </label>
              <div className="toolbar-right">
                <label className="filter-control">
                  <Filter size={15} />
                  <select
                    aria-label="Filter by status"
                    value={statusFilter}
                    onChange={(event) => {
                      setStatusFilter(
                        event.target.value as RequestStatus | "All statuses",
                      );
                      setCurrentPage(1);
                    }}
                  >
                    {requestStatusList.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>
                  <ChevronDown size={14} />
                </label>
                <button
                  className="outline-button filter-button"
                  type="button"
                  onClick={() => {
                    setStatusFilter("All statuses");
                    setSearchInput("");
                    setSorting([{ id: "createdAt", desc: true }]);
                    setCurrentPage(1);
                  }}
                >
                  <SlidersHorizontal size={15} /> Reset
                </button>
              </div>
            </div>

            {requestQuery.isError ? (
              <div className="table-state" role="alert">
                <div className="state-icon">
                  <Radio size={21} />
                </div>
                <h3>We couldn’t load the request queue</h3>
                <p>
                  Check your connection and try again. Your filters are still
                  here.
                </p>
                <button
                  className="primary-small"
                  type="button"
                  onClick={() => requestQuery.refetch()}
                >
                  <RefreshCw size={14} /> Retry loading
                </button>
              </div>
            ) : requestQuery.isPending ? (
              <div className="table-state">
                <div className="loading-mark">
                  <Radio size={19} />
                </div>
                <p>Loading service requests…</p>
              </div>
            ) : totalRequests === 0 ? (
              <div className="table-state">
                <div className="state-icon">
                  <Search size={20} />
                </div>
                <h3>No matching requests</h3>
                <p>Try a different search term or clear your status filter.</p>
                <button
                  className="text-button"
                  type="button"
                  onClick={() => {
                    setSearchInput("");
                    setStatusFilter("All statuses");
                  }}
                >
                  Clear filters
                </button>
              </div>
            ) : (
              <div className="table-scroll">
                <table className="requests-table">
                  <thead>
                    <tr>
                      {table.getHeaderGroups()[0].headers.map((header) => {
                        const canSort = header.column.getCanSort();
                        const sorted = header.column.getIsSorted();
                        return (
                          <th key={header.id}>
                            <button
                              type="button"
                              disabled={!canSort}
                              onClick={header.column.getToggleSortingHandler()}
                              className={canSort ? "sortable-header" : ""}
                            >
                              {flexRender(
                                header.column.columnDef.header,
                                header.getContext(),
                              )}
                              {canSort &&
                                (sorted === "asc" ? (
                                  <ArrowUp size={13} />
                                ) : sorted === "desc" ? (
                                  <ArrowDown size={13} />
                                ) : (
                                  <ArrowDownUp
                                    size={13}
                                    className="sort-muted"
                                  />
                                ))}
                            </button>
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody>
                    {table.getRowModel().rows.map((row) => (
                      <tr
                        key={row.id}
                        onDoubleClick={() => setSelectedId(row.original.id)}
                      >
                        {row.getVisibleCells().map((cell) => (
                          <td key={cell.id}>
                            {flexRender(
                              cell.column.columnDef.cell,
                              cell.getContext(),
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {!requestQuery.isError && totalRequests > 0 && (
              <div className="table-pagination">
                <span>
                  Showing{" "}
                  <strong>
                    {(visiblePage - 1) * pageSize + 1}–
                    {Math.min(visiblePage * pageSize, totalRequests)}
                  </strong>{" "}
                  of <strong>{totalRequests}</strong> requests
                </span>
                <div className="pagination-controls">
                  <label>
                    Rows per page
                    <select
                      value={pageSize}
                      onChange={(event) => {
                        setPageSize(Number(event.target.value));
                        setCurrentPage(1);
                      }}
                      aria-label="Rows per page"
                    >
                      <option value={8}>8</option>
                      <option value={12}>12</option>
                      <option value={20}>20</option>
                    </select>
                  </label>
                  <span className="page-number">
                    Page <strong>{visiblePage}</strong> of{" "}
                    <strong>{totalPages}</strong>
                  </span>
                  <button
                    type="button"
                    aria-label="Previous page"
                    disabled={visiblePage <= 1}
                    onClick={() => setCurrentPage(Math.max(1, visiblePage - 1))}
                  >
                    <ChevronLeft size={17} />
                  </button>
                  <button
                    type="button"
                    aria-label="Next page"
                    disabled={visiblePage >= totalPages}
                    onClick={() => setCurrentPage(visiblePage + 1)}
                  >
                    <ChevronRight size={17} />
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      </main>

      {selectedId && (
        <div
          className="drawer-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeDetails();
          }}
        >
          <aside
            className="details-drawer"
            role="dialog"
            aria-modal="true"
            aria-labelledby="detail-title"
          >
            <div className="drawer-header">
              <div>
                <p className="panel-eyebrow">REQUEST DETAILS</p>
                <h2 id="detail-title">{selectedId}</h2>
              </div>
              <button
                className="icon-button"
                type="button"
                aria-label="Close details"
                onClick={closeDetails}
              >
                <X size={18} />
              </button>
            </div>
            {detailQuery.isPending ? (
              <div className="drawer-state">Loading request details…</div>
            ) : detailQuery.isError ? (
              <div className="drawer-state" role="alert">
                <p>{detailQuery.error.message}</p>
                <button
                  className="outline-button"
                  type="button"
                  onClick={() => detailQuery.refetch()}
                >
                  Retry
                </button>
              </div>
            ) : (
              selectedRequest && (
                <>
                  <div className="detail-status-row">
                    <StatusBadge status={selectedRequest.status} />
                    <span>
                      Updated {formatAgo(selectedRequest.updatedAt, clock)}
                    </span>
                  </div>
                  <div className="detail-section">
                    <p className="panel-eyebrow">CUSTOMER</p>
                    <div className="detail-person">
                      <span className="customer-avatar detail-avatar">
                        {selectedRequest.customer
                          .split(" ")
                          .map((part) => part[0])
                          .join("")}
                      </span>
                      <div>
                        <strong>{selectedRequest.customer}</strong>
                        <small>Service request customer</small>
                      </div>
                    </div>
                  </div>
                  <div className="detail-section">
                    <p className="panel-eyebrow">ASSIGNED PROVIDER</p>
                    {selectedProvider ? (
                      <div className="detail-person">
                        <span className="provider-avatar detail-provider-avatar">
                          {selectedProvider.name
                            .split(" ")
                            .map((part) => part[0])
                            .join("")}
                        </span>
                        <div>
                          <strong>{selectedProvider.name}</strong>
                          <small>
                            <ProviderStatusBadge
                              status={selectedProvider.status}
                            />
                          </small>
                        </div>
                        <button
                          className="text-button location-button"
                          type="button"
                          onClick={() => {
                            closeDetails();
                            document
                              .getElementById("providers-section")
                              ?.scrollIntoView({ behavior: "smooth" });
                          }}
                        >
                          Locate
                        </button>
                      </div>
                    ) : (
                      <div className="detail-unassigned">
                        <span className="unassigned-dot" /> No provider assigned
                        yet
                      </div>
                    )}
                  </div>
                  <div className="detail-section">
                    <p className="panel-eyebrow">ROUTE</p>
                    <div className="route-point">
                      <span className="route-pin pickup-pin" />
                      <div>
                        <small>PICKUP</small>
                        <strong>
                          {selectedRequest.pickup.lat.toFixed(4)}° N,{" "}
                          {Math.abs(selectedRequest.pickup.lng).toFixed(4)}° W
                        </strong>
                      </div>
                      <button
                        className="coordinate-copy"
                        type="button"
                        title="Copy pickup coordinates"
                        onClick={() =>
                          void navigator.clipboard?.writeText(
                            `${selectedRequest.pickup.lat}, ${selectedRequest.pickup.lng}`,
                          )
                        }
                      >
                        <MapPin size={15} />
                      </button>
                    </div>
                    <div className="route-line" />
                    <div className="route-point">
                      <span className="route-pin destination-pin" />
                      <div>
                        <small>DESTINATION</small>
                        <strong>
                          {selectedRequest.destination.lat.toFixed(4)}° N,{" "}
                          {Math.abs(selectedRequest.destination.lng).toFixed(4)}
                          ° W
                        </strong>
                      </div>
                      <button
                        className="coordinate-copy"
                        type="button"
                        title="Copy destination coordinates"
                        onClick={() =>
                          void navigator.clipboard?.writeText(
                            `${selectedRequest.destination.lat}, ${selectedRequest.destination.lng}`,
                          )
                        }
                      >
                        <MapPin size={15} />
                      </button>
                    </div>
                  </div>
                  <div className="detail-section timestamp-grid">
                    <div>
                      <p className="panel-eyebrow">CREATED</p>
                      <strong>{formatTime(selectedRequest.createdAt)}</strong>
                    </div>
                    <div>
                      <p className="panel-eyebrow">LAST UPDATED</p>
                      <strong>{formatTime(selectedRequest.updatedAt)}</strong>
                    </div>
                  </div>
                  {actionError && (
                    <div className="action-error" role="alert">
                      {actionError}
                    </div>
                  )}
                  <div className="drawer-footer">
                    {confirmCancel ? (
                      <div className="cancel-confirm">
                        <p>
                          Cancel this pending request? This action can’t be
                          undone.
                        </p>
                        <button
                          className="danger-outline"
                          type="button"
                          disabled={cancelRequest.isPending}
                          onClick={() => setConfirmCancel(false)}
                        >
                          Keep request
                        </button>
                        <button
                          className="danger-button"
                          type="button"
                          disabled={cancelRequest.isPending}
                          onClick={() =>
                            cancelRequest.mutate(selectedRequest.id)
                          }
                        >
                          {cancelRequest.isPending
                            ? "Cancelling…"
                            : "Confirm cancel"}
                        </button>
                      </div>
                    ) : isAdmin && selectedRequest.status === "Pending" ? (
                      <button
                        className="danger-button full-width"
                        type="button"
                        onClick={() => {
                          setActionError("");
                          setConfirmCancel(true);
                        }}
                      >
                        <X size={15} /> Cancel request
                      </button>
                    ) : (
                      <p className="permission-note">
                        <ShieldCheck size={15} />{" "}
                        {isAdmin
                          ? "This request can no longer be cancelled."
                          : "Read-only access · Only Operations Admins can cancel requests."}
                      </p>
                    )}
                  </div>
                </>
              )
            )}
          </aside>
        </div>
      )}
      {toast && (
        <div className="toast-message" role="status">
          {toast}
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => setToast("")}
          >
            <X size={14} />
          </button>
        </div>
      )}
    </div>
  );
}
