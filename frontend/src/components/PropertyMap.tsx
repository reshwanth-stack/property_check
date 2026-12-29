import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Crosshair, MapPin, Navigation } from 'lucide-react';
import { MAP_TILES, type MapLayerMode } from '../mapConfig';
import type { NearbyPlace } from '../types';

interface PropertyMapProps {
  latitude: number | null;
  longitude: number | null;
  address: string;
  elevation: number | null;
  elevationUnit: string;
  elevationStatus: string;
  nearbyPlaces: NearbyPlace[];
}

const COLORS: Record<string, string> = {
  Hospital: '#b91c1c',
  School: '#1d4ed8',
  Supermarket: '#15803d',
  Transport: '#7e22ce',
  'Main Road': '#475569',
  'Point of Interest': '#b08d57',
};

const STORAGE_KEY = 'hc_map_layer_mode';

export const PropertyMap: React.FC<PropertyMapProps> = ({
  latitude,
  longitude,
  address,
  elevation,
  elevationUnit,
  elevationStatus,
  nearbyPlaces,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const groupRef = useRef<L.LayerGroup | null>(null);
  const tileRef = useRef<L.TileLayer | null>(null);
  const [mode, setMode] = useState<MapLayerMode>(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved === 'satellite' ? 'satellite' : 'map';
  });

  const hasCoords = latitude !== null && longitude !== null;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const initial = MAP_TILES[mode];
    const map = L.map(containerRef.current, {
      center: [hasCoords ? latitude : 37.7749, hasCoords ? longitude : -122.4194],
      zoom: hasCoords ? 16 : 4,
      zoomControl: true,
      scrollWheelZoom: true,
      keyboard: true,
    });
    tileRef.current = L.tileLayer(initial.url, {
      attribution: initial.attribution,
      maxZoom: initial.maxZoom,
    }).addTo(map);
    groupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, mode);
    const map = mapRef.current;
    if (!map) return;
    if (tileRef.current) map.removeLayer(tileRef.current);
    const cfg = MAP_TILES[mode];
    tileRef.current = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxZoom: cfg.maxZoom,
    }).addTo(map);
  }, [mode]);

  useEffect(() => {
    const map = mapRef.current;
    const group = groupRef.current;
    if (!map || !group) return;
    group.clearLayers();
    if (latitude !== null && longitude !== null) {
      map.setView([latitude, longitude], 16, { animate: true });
      const pin = L.divIcon({
        className: 'hc-pin',
        html: `<div style="width:28px;height:28px;background:#14233C;border:3px solid #C9A875;border-radius:50%;box-shadow:0 4px 10px rgba(0,0,0,0.3);display:flex;align-items:center;justify-content:center;color:#F8F5EF;font-weight:700;font-size:12px;">H</div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });
      L.marker([latitude, longitude], { icon: pin })
        .bindPopup(`<strong>${address}</strong><br/><span style="font-size:11px;color:#4B5F78">${latitude.toFixed(5)}, ${longitude.toFixed(5)}</span>`)
        .addTo(group)
        .openPopup();

      nearbyPlaces.forEach((p) => {
        const c = COLORS[p.category] || '#b08d57';
        const icon = L.divIcon({
          className: 'hc-poi',
          html: `<div style="width:13px;height:13px;background:${c};border:2px solid #fff;border-radius:50%;box-shadow:0 2px 5px rgba(0,0,0,0.25);"></div>`,
          iconSize: [13, 13],
          iconAnchor: [6, 6],
        });
        L.marker([p.lat, p.lon], { icon })
          .bindPopup(`<strong>${p.name}</strong><br/><span style="font-size:11px;color:${c};font-weight:600">${p.category}</span><br/><span style="font-size:11px">${p.distance_km} km away</span>`)
          .addTo(group);
      });
    }
  }, [latitude, longitude, address, nearbyPlaces]);

  const handleRecenter = () => {
    if (mapRef.current && latitude !== null && longitude !== null) {
      mapRef.current.setView([latitude, longitude], 16, { animate: true });
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const map = mapRef.current;
    if (!map) return;
    if (e.key === 'Home') { e.preventDefault(); map.panBy([-240, 0]); }
    else if (e.key === 'End') { e.preventDefault(); map.panBy([240, 0]); }
    else if (e.key === 'PageUp') { e.preventDefault(); map.panBy([0, -240]); }
    else if (e.key === 'PageDown') { e.preventDefault(); map.panBy([0, 240]); }
    else if (e.key === '+' || e.key === '=') { e.preventDefault(); map.zoomIn(); }
    else if (e.key === '-') { e.preventDefault(); map.zoomOut(); }
  };

  return (
    <div
      tabIndex={0}
      onKeyDown={handleKeyDown}
      aria-label="Interactive property map. Use arrow keys to pan, plus and minus to zoom."
      className="sticky top-24 overflow-hidden rounded-3xl border border-[#dfd8ca] bg-white shadow-sm focus:outline-none focus:ring-2 focus:ring-gold"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ece6da] px-4 py-3">
        <div className="flex items-center gap-2">
          <MapPin className="h-4 w-4 text-gold-dark" />
          <span className="font-serif text-sm font-bold text-navy">Location Context</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setMode('map')}
            className={`rounded-full px-3 py-1 text-xs font-semibold transition ${mode === 'map' ? 'bg-navy text-white' : 'bg-cream text-slatebg hover:text-navy'}`}
          >
            Map
          </button>
          <button
            type="button"
            onClick={() => setMode('satellite')}
            className={`rounded-full px-3 py-1 text-xs font-semibold transition ${mode === 'satellite' ? 'bg-navy text-white' : 'bg-cream text-slatebg hover:text-navy'}`}
          >
            Satellite
          </button>
          {hasCoords && (
            <button
              type="button"
              onClick={handleRecenter}
              title="Re-center on property"
              className="inline-flex items-center gap-1 rounded-full border border-[#d6cfc2] bg-white px-2.5 py-1 text-xs font-semibold text-navy hover:bg-cream"
            >
              <Crosshair className="h-3.5 w-3.5 text-gold-dark" /> Re-center
            </button>
          )}
        </div>
      </div>

      <div ref={containerRef} className="h-[340px] w-full bg-cream lg:h-[430px]" />

      <div className="space-y-2 border-t border-[#ece6da] bg-cream/60 p-4 text-xs">
        {hasCoords ? (
          <>
            <div className="flex justify-between">
              <span className="text-slatebg">Coordinates</span>
              <span className="font-mono font-semibold text-navy">{latitude.toFixed(5)}, {longitude.toFixed(5)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slatebg">Elevation</span>
              <span className="font-semibold text-navy">{elevation !== null ? `${elevation} ${elevationUnit}` : (elevationStatus || 'Elevation not available')}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slatebg">Nearby Places</span>
              <span className="font-semibold text-navy">{nearbyPlaces.length > 0 ? `${nearbyPlaces.length} markers plotted` : 'Nearby data not available'}</span>
            </div>
            <p className="text-[11px] text-slatebg">
              Satellite imagery provides visual context only; verify current property condition on site.
            </p>
            <p className="text-[10px] text-slatebg/80">
              Keyboard: arrows pan • +/- zoom • Home/End horizontal • Page Up/Down vertical
            </p>
          </>
        ) : (
          <div className="flex items-center gap-2 text-slatebg">
            <Navigation className="h-4 w-4 text-gold-dark" />
            Enter an address and press Enter or Locate in Step 1 to display its pin and nearby context.
          </div>
        )}
      </div>
    </div>
  );
};
