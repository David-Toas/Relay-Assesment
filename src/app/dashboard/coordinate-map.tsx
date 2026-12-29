"use client";

import { MapPin, Truck } from "lucide-react";
import { useMemo } from "react";
import type { Provider } from "@/lib/types";

export function CoordinateMap({
  providers,
  now,
  onProviderSelect,
}: {
  providers: Provider[];
  now: number;
  onProviderSelect: (provider: Provider) => void;
}) {
  const points = useMemo(() => providers.map((provider) => ({
    provider,
    x: Math.max(5, Math.min(95, ((provider.location.lng + 97.8) / 0.11) * 100)),
    y: Math.max(7, Math.min(93, ((30.31 - provider.location.lat) / 0.08) * 100)),
  })), [providers]);
  return (
    <div className="map-frame" role="region" aria-label="Coordinate-based provider map of Austin, Texas">
      <div className="map-grid" />
      <div className="map-river" />
      <div className="map-road road-one" /><div className="map-road road-two" />
      <div className="map-road road-three" /><div className="map-road road-four" />
      <span className="map-place place-one">DOWNTOWN</span>
      <span className="map-place place-two">EAST AUSTIN</span>
      <span className="map-place place-three">ZILKER</span>
      {points.map(({ provider, x, y }) => {
        const stale = now - new Date(provider.updatedAt).getTime() > 5 * 60_000;
        const statusClass = provider.status.toLowerCase().replace(" ", "-");
        const locationUpdatedAt = new Date(provider.updatedAt).toLocaleTimeString([], {
          hour: "numeric",
          minute: "2-digit",
        });
        return (
          <button
            type="button"
            key={provider.id}
            className={`map-pin map-pin-${statusClass} ${stale ? "pin-stale" : ""}`}
            style={{ left: `${x}%`, top: `${y}%` }}
            title={`${provider.name} · ${provider.status}${stale ? " · stale location" : ""} · location updated ${locationUpdatedAt}`}
            aria-label={`${provider.name}, ${provider.status}${stale ? ", stale location" : ""}, location updated at ${locationUpdatedAt}`}
            onClick={() => onProviderSelect(provider)}
          >
            <Truck size={14} />
          </button>
        );
      })}
      <div className="map-scale"><MapPin size={12} /> AUSTIN, TX <span>30.27° N · 97.74° W</span></div>
      <div className="map-legend"><span><i className="legend-green" /> Available</span><span><i className="legend-blue" /> En route</span><span><i className="legend-amber" /> Busy</span><span><i className="legend-gray" /> Offline</span></div>
    </div>
  );
}
