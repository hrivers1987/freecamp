import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import 'leaflet.markercluster';
import type { BBox, LatLng, MapLayer, Site } from '../types';
import { LAND_COLORS, boundsToBBox } from '../lib/format';

export interface MapHandle {
  flyToSite: (site: Pick<Site, 'lat' | 'lng'>) => void;
  flyTo: (lat: number, lng: number, zoom: number) => void;
  zoomIn: () => void;
}

interface MapViewProps {
  sites: Site[];
  customPins: Site[];
  selectedSiteId: string | null;
  searchMarker: { lat: number; lng: number; label: string } | null;
  pendingPin: LatLng | null;
  addMode: boolean;
  mapLayer: MapLayer;
  onMapLayerChange: (layer: MapLayer) => void;
  onToggleAddMode: () => void;
  onMapPick: (point: LatLng) => void;
  onSelectSite: (site: Site) => void;
  onBoundsChange: (bbox: BBox) => void;
  onUserMove: () => void;
  initialCenter: [number, number];
  initialZoom: number;
}

const TENT_SVG =
  '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 3.2 2.4 20.2h6.2L12 13.5l3.4 6.7h6.2L12 3.2Z" fill="currentColor"/><path d="m12 13.5-1.9 6.7h3.8L12 13.5Z" fill="var(--pin-color)"/></svg>';

const USER_PIN_COLOR = '#b45309';

const LAYER_LABELS: Record<MapLayer, string> = {
  map: 'Map',
  satellite: 'Satellite',
  terrain: 'Terrain',
};

const MAP_LAYERS: Record<MapLayer, { url: string; options: L.TileLayerOptions }> = {
  map: {
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    options: {
      maxZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
    },
  },
  satellite: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    options: {
      maxZoom: 19,
      attribution:
        'Tiles &copy; Esri, Maxar, Earthstar Geographics, and the GIS User Community',
    },
  },
  terrain: {
    url: 'https://tile.opentopomap.org/{z}/{x}/{y}.png',
    options: {
      maxZoom: 17,
      attribution:
        'Map data &copy; OpenStreetMap contributors, SRTM | Map style &copy; <a href="https://opentopomap.org" target="_blank" rel="noreferrer">OpenTopoMap</a> (CC-BY-SA)',
    },
  },
};

function pinIcon(site: Pick<Site, 'landType'>, selected: boolean, custom = false): L.DivIcon {
  const color = custom ? USER_PIN_COLOR : LAND_COLORS[site.landType] || LAND_COLORS.unknown;
  return L.divIcon({
    className: 'fc-pin-wrap',
    html: `<div class="fc-pin${selected ? ' fc-pin--selected' : ''}${custom ? ' fc-pin--custom' : ''}" style="--pin-color:${color}"><span class="fc-pin__head">${TENT_SVG}</span><span class="fc-pin__tip"></span></div>`,
    iconSize: [36, 46],
    iconAnchor: [18, 46],
  });
}

function clusterIcon(cluster: L.MarkerCluster): L.DivIcon {
  const count = cluster.getChildCount();
  return L.divIcon({
    className: 'fc-cluster-wrap',
    html: `<div class="fc-cluster"><span>${count > 999 ? '999+' : count}</span></div>`,
    iconSize: L.point(46, 46),
    iconAnchor: L.point(23, 23),
  });
}

interface MarkerEntry {
  marker: L.Marker;
  site: Site;
}

export const MapView = forwardRef<MapHandle, MapViewProps>(function MapView(
  {
    sites,
    customPins,
    selectedSiteId,
    searchMarker,
    pendingPin,
    addMode,
    mapLayer,
    onMapLayerChange,
    onToggleAddMode,
    onMapPick,
    onSelectSite,
    onBoundsChange,
    onUserMove,
    initialCenter,
    initialZoom,
  },
  ref,
) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const baseLayerRef = useRef<L.TileLayer | null>(null);
  const baseLayerIdRef = useRef<MapLayer | null>(null);
  const clustersRef = useRef<L.MarkerClusterGroup | null>(null);
  const customLayerRef = useRef<L.LayerGroup | null>(null);
  const searchLayerRef = useRef<L.LayerGroup | null>(null);
  const pendingLayerRef = useRef<L.LayerGroup | null>(null);
  const markersByIdRef = useRef<Map<string, MarkerEntry>>(new Map());
  const customMarkersRef = useRef<Map<string, MarkerEntry>>(new Map());
  const previousSelectedRef = useRef<string | null>(null);

  const onSelectRef = useRef(onSelectSite);
  const onBoundsRef = useRef(onBoundsChange);
  const onUserMoveRef = useRef(onUserMove);
  const onMapPickRef = useRef(onMapPick);
  const addModeRef = useRef(addMode);
  const mapLayerRef = useRef(mapLayer);
  onSelectRef.current = onSelectSite;
  onBoundsRef.current = onBoundsChange;
  onUserMoveRef.current = onUserMove;
  onMapPickRef.current = onMapPick;
  addModeRef.current = addMode;
  mapLayerRef.current = mapLayer;

  useImperativeHandle(
    ref,
    () => ({
      flyToSite: (site) => {
        const map = mapRef.current;
        if (!map) return;
        const targetZoom = Math.max(map.getZoom(), 11);
        map.flyTo([site.lat, site.lng], targetZoom, { duration: 0.8 });
      },
      flyTo: (lat, lng, zoom) => {
        mapRef.current?.flyTo([lat, lng], zoom, { duration: 0.85 });
      },
      zoomIn: () => {
        mapRef.current?.zoomIn(2);
      },
    }),
    [],
  );

  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapRef.current) return undefined;

    const map = L.map(container, {
      center: initialCenter,
      zoom: initialZoom,
      minZoom: 4,
      maxZoom: 18,
      zoomControl: false,
      attributionControl: false,
      zoomSnap: 0.5,
      wheelPxPerZoomLevel: 100,
    });
    mapRef.current = map;

    const addBaseLayer = (layer: MapLayer) => {
      const config = MAP_LAYERS[layer];
      baseLayerRef.current?.remove();
      const tileLayer = L.tileLayer(config.url, config.options);
      tileLayer.addTo(map);
      baseLayerRef.current = tileLayer;
      baseLayerIdRef.current = layer;
    };
    addBaseLayer(mapLayerRef.current);

    L.control.attribution({ position: 'bottomleft', prefix: false }).addTo(map);
    L.control.zoom({ position: 'bottomright', zoomInTitle: 'Zoom in', zoomOutTitle: 'Zoom out' }).addTo(map);

    const clusters = L.markerClusterGroup({
      showCoverageOnHover: false,
      maxClusterRadius: (zoom: number) => (zoom >= 15 ? 40 : 54),
      spiderfyOnMaxZoom: true,
      chunkedLoading: true,
      removeOutsideVisibleBounds: true,
      animate: true,
      iconCreateFunction: clusterIcon,
    });
    clusters.addTo(map);
    clustersRef.current = clusters;

    const customLayer = L.layerGroup().addTo(map);
    customLayerRef.current = customLayer;

    const searchLayer = L.layerGroup().addTo(map);
    searchLayerRef.current = searchLayer;

    const pendingLayer = L.layerGroup().addTo(map);
    pendingLayerRef.current = pendingLayer;

    let ignoreMoveEnd = false;
    const emitBounds = (force = false) => {
      if (!force && ignoreMoveEnd) return;
      if (!mapRef.current) return;
      onBoundsRef.current(boundsToBBox(map.getBounds()));
    };

    const onMoveEnd = () => emitBounds(false);
    map.on('moveend', onMoveEnd);
    map.on('dragstart', () => onUserMoveRef.current());
    map.on('click', (event: L.LeafletMouseEvent) => {
      if (!addModeRef.current) return;
      onMapPickRef.current({ lat: event.latlng.lat, lng: event.latlng.lng });
    });
    map.whenReady(() => emitBounds(true));

    // When the mobile sheet opens, the map gets smaller. Do not reload just for that.
    // When the sheet closes and the map grows again, reload so the new visible area has pins.
    let lastWidth = container.clientWidth;
    let lastHeight = container.clientHeight;
    const observer = new ResizeObserver(() => {
      const nextWidth = container.clientWidth;
      const nextHeight = container.clientHeight;
      const grew = nextWidth > lastWidth + 1 || nextHeight > lastHeight + 1;
      lastWidth = nextWidth;
      lastHeight = nextHeight;
      if (!grew) {
        ignoreMoveEnd = true;
        map.invalidateSize({ animate: false });
        window.setTimeout(() => {
          ignoreMoveEnd = false;
        }, 150);
      } else {
        map.invalidateSize({ animate: false });
      }
    });
    observer.observe(container);

    return () => {
      observer.disconnect();
      map.off('moveend', onMoveEnd);
      map.remove();
      mapRef.current = null;
      baseLayerRef.current = null;
      baseLayerIdRef.current = null;
      clustersRef.current = null;
      customLayerRef.current = null;
      searchLayerRef.current = null;
      pendingLayerRef.current = null;
      markersByIdRef.current.clear();
      customMarkersRef.current.clear();
      previousSelectedRef.current = null;
    };
    // The map is created once. Callbacks and the initial layer are read through refs above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Swap the base tiles when the map type changes.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || baseLayerIdRef.current === mapLayer) return;
    const config = MAP_LAYERS[mapLayer];
    baseLayerRef.current?.remove();
    const tileLayer = L.tileLayer(config.url, config.options);
    tileLayer.addTo(map);
    baseLayerRef.current = tileLayer;
    baseLayerIdRef.current = mapLayer;
  }, [mapLayer]);

  // Show the right cursor while the map is waiting for a new pin tap.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    container.classList.toggle('map-canvas--adding', addMode);
  }, [addMode]);

  useEffect(() => {
    const clusters = clustersRef.current;
    if (!clusters) return;
    clusters.clearLayers();
    markersByIdRef.current.clear();

    const markers: L.Marker[] = [];
    for (const site of sites) {
      const marker = L.marker([site.lat, site.lng], {
        icon: pinIcon(site, site.id === selectedSiteId),
        title: site.name,
        alt: site.name,
        keyboard: true,
        riseOnHover: true,
      });
      marker.on('click', () => onSelectRef.current(site));
      markersByIdRef.current.set(site.id, { marker, site });
      markers.push(marker);
    }
    clusters.addLayers(markers);
    // selectedSiteId is read here for initial icon state; the next effect updates selection only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sites]);

  // User-added pins stay outside the clusters so they are always easy to find.
  useEffect(() => {
    const layer = customLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    customMarkersRef.current.clear();
    for (const site of customPins) {
      const marker = L.marker([site.lat, site.lng], {
        icon: pinIcon(site, site.id === selectedSiteId, true),
        title: site.name,
        alt: site.name,
        keyboard: true,
        riseOnHover: true,
        zIndexOffset: 500,
      });
      marker.on('click', () => onSelectRef.current(site));
      customMarkersRef.current.set(site.id, { marker, site });
      layer.addLayer(marker);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customPins]);

  useEffect(() => {
    const previous = previousSelectedRef.current;
    const ids = new Set<string>();
    if (previous) ids.add(previous);
    if (selectedSiteId) ids.add(selectedSiteId);

    for (const id of ids) {
      const isSelected = id === selectedSiteId;
      const entry = markersByIdRef.current.get(id);
      if (entry) {
        entry.marker.setIcon(pinIcon(entry.site, isSelected));
        entry.marker.setZIndexOffset(isSelected ? 1000 : 0);
      }
      const customEntry = customMarkersRef.current.get(id);
      if (customEntry) {
        customEntry.marker.setIcon(pinIcon(customEntry.site, isSelected, true));
        customEntry.marker.setZIndexOffset(isSelected ? 1000 : 500);
      }
    }
    previousSelectedRef.current = selectedSiteId;
  }, [selectedSiteId]);

  useEffect(() => {
    const layer = searchLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    if (searchMarker) {
      L.circleMarker([searchMarker.lat, searchMarker.lng], {
        radius: 8,
        color: '#1c2a22',
        weight: 3,
        fillColor: '#ffffff',
        fillOpacity: 1,
        interactive: false,
      }).addTo(layer);
    }
  }, [searchMarker]);

  useEffect(() => {
    const layer = pendingLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    if (pendingPin) {
      L.marker([pendingPin.lat, pendingPin.lng], {
        icon: L.divIcon({
          className: 'fc-pin-wrap',
          html: `<div class="fc-pin fc-pin--custom fc-pin--selected fc-pin--pending" style="--pin-color:${USER_PIN_COLOR}"><span class="fc-pin__head">${TENT_SVG}</span><span class="fc-pin__tip"></span></div>`,
          iconSize: [36, 46],
          iconAnchor: [18, 46],
        }),
        title: 'New campsite pin',
        interactive: false,
        zIndexOffset: 1200,
      }).addTo(layer);
    }
  }, [pendingPin]);

  return (
    <>
      <div ref={containerRef} className="map-canvas" aria-label="Map of campsites" />
      <div className="map-tools">
        <div className="layer-switch" role="group" aria-label="Map type">
          {(Object.keys(LAYER_LABELS) as MapLayer[]).map((layer) => (
            <button
              key={layer}
              type="button"
              className={`layer-btn${mapLayer === layer ? ' layer-btn--active' : ''}`}
              aria-pressed={mapLayer === layer}
              onClick={() => onMapLayerChange(layer)}
            >
              {LAYER_LABELS[layer]}
            </button>
          ))}
        </div>
      </div>
      <button
        type="button"
        className={`map-add-btn${addMode ? ' map-add-btn--active' : ''}`}
        onClick={onToggleAddMode}
        aria-pressed={addMode}
      >
        {addMode ? 'Cancel' : '+ Add campsite'}
      </button>
      {addMode && (
        <div className="map-hint" role="status">
          Tap the map where the new campsite is.
        </div>
      )}
    </>
  );
});
