"use client";

import { divIcon } from "leaflet";
import { MapContainer, Marker, Popup, TileLayer } from "react-leaflet";
import type { Provider } from "@/lib/types";

const tileUrl =
  process.env.NEXT_PUBLIC_OSM_TILE_URL ||
  "https://tile.openstreetmap.org/{z}/{x}/{y}.png";

function markerClass(provider: Provider, stale: boolean) {
  return [
    "provider-map-marker",
    `provider-map-marker-${provider.status.toLowerCase().replace(" ", "-")}`,
    stale ? "provider-map-marker-stale" : "",
  ]
    .filter(Boolean)
    .join(" ");
}

export default function LeafletProviderMap({
  providers,
  now,
  onProviderSelect,
  onTileError,
}: {
  providers: Provider[];
  now: number;
  onProviderSelect: (provider: Provider) => void;
  onTileError: () => void;
}) {
  return (
    <div
      className="leaflet-map-frame"
      role="region"
      aria-label="Live provider map of Austin, Texas"
    >
      <MapContainer
        className="leaflet-map-canvas"
        center={[30.2672, -97.7431]}
        zoom={12}
        minZoom={10}
        maxZoom={18}
        scrollWheelZoom={false}
        attributionControl
      >
        <TileLayer
          url={tileUrl}
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a>'
          eventHandlers={{ tileerror: onTileError }}
        />
        {providers.map((provider) => {
          const stale =
            now - new Date(provider.updatedAt).getTime() > 5 * 60_000;
          const icon = divIcon({
            className: markerClass(provider, stale),
            html: `<span aria-hidden="true">${provider.name
              .split(" ")
              .map((part) => part[0])
              .join("")}</span>`,
            iconSize: [31, 31],
            iconAnchor: [15.5, 15.5],
          });
          return (
            <Marker
              key={provider.id}
              position={[provider.location.lat, provider.location.lng]}
              icon={icon}
              title={`${provider.name} · ${provider.status}${stale ? " · stale location" : ""}`}
              alt={`${provider.name}, ${provider.status}${stale ? ", stale location" : ""}`}
              keyboard
              eventHandlers={{ click: () => onProviderSelect(provider) }}
            >
              <Popup>
                <div className="provider-popup">
                  <strong>{provider.name}</strong>
                  <span>
                    {provider.status}
                    {stale ? " · Stale location" : ""}
                  </span>
                  <small>
                    {provider.location.lat.toFixed(4)},{" "}
                    {provider.location.lng.toFixed(4)}
                  </small>
                  <small>
                    Location updated{" "}
                    {new Date(provider.updatedAt).toLocaleTimeString([], {
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                  </small>
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>
      <div className="leaflet-map-legend" aria-label="Provider status legend">
        <span>
          <i className="legend-green" /> Available
        </span>
        <span>
          <i className="legend-blue" /> En route
        </span>
        <span>
          <i className="legend-amber" /> Busy
        </span>
        <span>
          <i className="legend-gray" /> Offline
        </span>
      </div>
    </div>
  );
}
