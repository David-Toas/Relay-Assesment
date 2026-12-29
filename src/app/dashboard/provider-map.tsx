"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import type { Provider } from "@/lib/types";
import { CoordinateMap } from "./coordinate-map";

const LeafletProviderMap = dynamic(() => import("./leaflet-provider-map"), {
  ssr: false,
  loading: () => <div className="map-loading" role="status">Loading geographic map…</div>,
});

export function ProviderMap({
  providers,
  now,
  onProviderSelect,
}: {
  providers: Provider[];
  now: number;
  onProviderSelect: (provider: Provider) => void;
}) {
  const [tileError, setTileError] = useState(false);

  if (tileError) {
    return (
      <>
        <div className="map-fallback-notice" role="status">
          Street map tiles are unavailable. Showing provider coordinates instead.
          <button type="button" onClick={() => setTileError(false)}>Retry map tiles</button>
        </div>
        <CoordinateMap providers={providers} now={now} onProviderSelect={onProviderSelect} />
      </>
    );
  }

  return (
    <LeafletProviderMap
      providers={providers}
      now={now}
      onProviderSelect={onProviderSelect}
      onTileError={() => setTileError(true)}
    />
  );
}
