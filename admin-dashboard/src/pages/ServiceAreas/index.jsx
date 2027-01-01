import { useEffect, useState, useCallback, useRef } from 'react';
import L from 'leaflet';
import {
  MapContainer, TileLayer, Circle, CircleMarker, Polygon, Marker,
  Popup, Tooltip, useMap, useMapEvents,
} from 'react-leaflet';
import { serviceAreaAPI, buAPI } from '../../services/api';
import Badge from '../../components/ui/Badge';
import { Eye, EyeOff, CheckCircle, XCircle, Info, Loader2, Search, Maximize2, Minimize2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { SearchInput, Pagination } from '../../components/ui/ListControls';

const SAVED_AREA_COLOR = '#16a34a'; // same color for all saved service areas
const DEFAULT_CENTER_OBJ = { lat: 17.4947, lng: 78.3996 }; // KPHB fallback
const DEFAULT_CENTER = [DEFAULT_CENTER_OBJ.lat, DEFAULT_CENTER_OBJ.lng];
const FALLBACK_AREA_RADIUS_M = 1500;

const BLUE = {
  color: '#3b82f6', weight: 2.5, opacity: 0.95,
  fillColor: '#3b82f6', fillOpacity: 0.15,
};
const toLatLngArray = (paths) => (paths || []).map(p =>
  Array.isArray(p) ? p : [p.lat, p.lng]
);

const boundsCenter = (paths) => {
  if (!paths?.length) return null;
  const lats = paths.map(p => p.lat);
  const lngs = paths.map(p => p.lng);
  return {
    lat: (Math.min(...lats) + Math.max(...lats)) / 2,
    lng: (Math.min(...lngs) + Math.max(...lngs)) / 2,
  };
};

// Blue dot for every real PG/hostel point returned by OpenStreetMap.
const hostelDotIcon = L.divIcon({
  className: '',
  html: `<div style="width:16px;height:16px;border-radius:50%;background:#2563eb;
      border:2px solid white;box-shadow:0 1px 5px rgba(15,23,42,.45);"></div>`,
  iconSize: [16, 16],
  iconAnchor: [8, 8],
});

function MapBridge({ onReady, onZoom, onMapClick, onMapDoubleClick }) {
  const map = useMap();
  useEffect(() => { onReady(map); }, [map, onReady]);
  useMapEvents({
    zoomend: () => onZoom(map.getZoom()),
    click: (e) => onMapClick?.(e.latlng),
    dblclick: (e) => onMapDoubleClick?.(e.latlng),
  });
  return null;
}

function FitToArea({ center }) {
  const map = useMap();
  useEffect(() => {
    if (center) map.setView([center.lat, center.lng], 16);
  }, [map, center]);
  return null;
}

export default function ServiceAreas() {
  const [bus, setBUs] = useState([]);
  const [areas, setAreas] = useState([]);
  const [listQ, setListQ] = useState('');
  const [listStatus, setListStatus] = useState('');
  const [listPage, setListPage] = useState(1);
  const [listPageSize, setListPageSize] = useState(10);

  // BU selection
  const [selectedBUId, setSelectedBUId] = useState('');
  const [buCenter, setBUCenter] = useState(null);

  // Map search
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchLabel, setSearchLabel] = useState('');

  // Map
  const [map, setMap] = useState(null);
  const skipClearRef = useRef(false);   // set when loading an area for edit
  const lastBUIdRef = useRef(undefined); // only clear the drawing when the BU actually changes
  const [zoom, setZoom] = useState(13);
  const [tab, setTab] = useState('map');
  const [showHostels, setShowHostels] = useState(true);
  const [isFullScreen, setIsFullScreen] = useState(false);

  // Drawing
  const [drawMode, setDrawMode] = useState(null); // null | 'circle' | 'polygon'
  const [drawnCircle, setDrawnCircle] = useState(null);
  const [drawnPolygon, setDrawnPolygon] = useState(null);
  const [circleAnchor, setCircleAnchor] = useState(null);
  const [saving, setSaving] = useState(false);
  const [editingAreaId, setEditingAreaId] = useState(null);

  const selectedBU = bus.find(b => b._id === selectedBUId) || null;
  const buHasLocation = !!selectedBU
    && Number.isFinite(selectedBU.lat) && Number.isFinite(selectedBU.lng);

  // Real PG/hostel points around the current map centre (live OSM).
  const [hostelPins, setHostelPins] = useState([]);
  const [hostelsLoading, setHostelsLoading] = useState(false);

  const hasDrawing = drawnCircle || drawnPolygon;

  const clearDrawing = useCallback(() => {
    setDrawnCircle(null);
    setDrawnPolygon(null);
    setCircleAnchor(null);
    setDrawMode(null);
    setEditingAreaId(null);
  }, []);

  // ── Map search ────────────────────────────────────────────────────────────
  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2 || q === searchLabel) {
      setSearchResults([]);
      setSearchOpen(false);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      setSearchLoading(true);
      try {
        const res = await serviceAreaAPI.search(q);
        if (!cancelled) {
          setSearchResults(res.data?.data || []);
          setSearchOpen(true);
        }
      } catch {
        if (!cancelled) setSearchResults([]);
      }
      if (!cancelled) setSearchLoading(false);
    }, 350);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [searchQuery, searchLabel]);

  const goToPlace = (place) => {
    setSearchOpen(false);
    setSearchQuery(place.name);
    setSearchLabel(place.name);
    setBUCenter({ lat: place.lat, lng: place.lng });
    map?.flyTo([place.lat, place.lng], 16, { duration: 0.8 });
    toast.success(`Map moved to ${place.name}`);
  };

  // ── Load data ─────────────────────────────────────────────────────────────
  const load = async () => {
    try {
      const [sr, br] = await Promise.all([serviceAreaAPI.list(), buAPI.list()]);
      setAreas(sr.data.data);
      setBUs(br.data.data.filter(b => b.isEnabled));
    } catch {}
  };
  useEffect(() => { load(); }, []);

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') setIsFullScreen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (!map || tab !== 'map') return;
    const t = setTimeout(() => {
      try {
        // MapContainer unmounts on tab change — never call invalidateSize on a destroyed map.
        if (map.getContainer()?.isConnected) map.invalidateSize();
      } catch { /* map already destroyed */ }
    }, 120);
    return () => clearTimeout(t);
  }, [map, isFullScreen, tab]);

  // ── BU selected → navigate to its saved centre or stored coordinates ──────
  useEffect(() => {
    const buKey = String(selectedBUId || '');
    const buChanged = lastBUIdRef.current !== undefined && lastBUIdRef.current !== buKey;
    lastBUIdRef.current = buKey;

    if (skipClearRef.current) {
      // An existing area was loaded for edit — keep its drawn shape.
      skipClearRef.current = false;
    } else if (buChanged) {
      setSearchLabel('');
      clearDrawing();
    }

    if (!selectedBUId || !selectedBU) {
      setBUCenter(null);
      return;
    }

    const saved = areas.find(a =>
      String(a.businessUnit) === String(selectedBUId) && a.isEnabled
    );

    if (saved?.type === 'radius' && saved.center?.coordinates) {
      setBUCenter({
        lat: saved.center.coordinates[1],
        lng: saved.center.coordinates[0],
      });
      return;
    }

    if (saved?.type === 'polygon' && saved.polygon?.length) {
      setBUCenter(boundsCenter(saved.polygon));
      return;
    }

    // Every BU has its own real centre, so Phase 1 / Phase 2 / other areas
    // navigate to different places without any boundary lookup.
    setBUCenter(buHasLocation
      ? { lat: selectedBU.lat, lng: selectedBU.lng }
      : null);
  }, [selectedBUId, selectedBU, buHasLocation, areas, clearDrawing]);

  // ── Live PG/hostel dots around the current centre ─────────────────────────
  useEffect(() => {
    if (!buCenter || !showHostels) {
      setHostelPins([]);
      return;
    }
    let cancelled = false;
    setHostelsLoading(true);

    serviceAreaAPI.hostels(buCenter.lat, buCenter.lng, 1800)
      .then(res => {
        if (!cancelled) setHostelPins(res.data?.data || []);
      })
      .catch(() => {
        if (!cancelled) setHostelPins([]);
      })
      .finally(() => {
        if (!cancelled) setHostelsLoading(false);
      });

    return () => { cancelled = true; };
  }, [buCenter, showHostels]);

  // ── Drawing on the map ────────────────────────────────────────────────────
  const handleMapClick = useCallback((latlng) => {
    if (!drawMode || !selectedBUId) return;
    const point = { lat: latlng.lat, lng: latlng.lng };

    if (drawMode === 'circle') {
      if (!circleAnchor) {
        setCircleAnchor(point);
        setDrawnCircle({ center: point, radius: 0 });
        setDrawnPolygon(null);
      } else {
        const radius = Math.round(
          L.latLng(circleAnchor.lat, circleAnchor.lng).distanceTo(L.latLng(point.lat, point.lng))
        );
        if (radius >= 10) {
          setDrawnCircle({ center: circleAnchor, radius });
          setDrawMode(null);
          setCircleAnchor(null);
          toast.success(`Circle: ${radius}m radius`);
        }
      }
      return;
    }

    if (drawMode === 'polygon') {
      setDrawnPolygon(prev => [...(prev || []), point]);
      setDrawnCircle(null);
    }
  }, [drawMode, selectedBUId, circleAnchor]);

  const handleMapDoubleClick = useCallback(() => {
    if (drawMode !== 'polygon') return;
    if (!drawnPolygon || drawnPolygon.length < 3) {
      toast.error('Mark at least 3 points');
      return;
    }
    setDrawMode(null);
    toast.success(`Polygon drawn · ${drawnPolygon.length} points`);
  }, [drawMode, drawnPolygon]);

  // ── Save / Update / Delete area ───────────────────────────────────────────
  const handleSave = async () => {
    if (!selectedBUId) { toast.error('Select a Business Unit first'); return; }
    if (!hasDrawing)   { toast.error('Draw an area on the map first'); return; }
    setSaving(true);
    try {
      const payload = { businessUnit: selectedBUId, isEnabled: true };
      if (drawnCircle) {
        payload.type         = 'radius';
        payload.center       = { type: 'Point', coordinates: [drawnCircle.center.lng, drawnCircle.center.lat] };
        payload.radiusMeters = drawnCircle.radius;
      } else {
        payload.type    = 'polygon';
        payload.polygon = drawnPolygon;
      }
      if (editingAreaId) {
        await serviceAreaAPI.update(editingAreaId, payload);
        toast.success('Service area updated!');
      } else {
        await serviceAreaAPI.create(payload);
        toast.success('Service area saved!');
      }
      clearDrawing();
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save');
    }
    setSaving(false);
  };

  const handleEditArea = (area) => {
    if (!area?.businessUnit?._id) return;
    // Prevent the BU-change effect from wiping the shape we are about to load.
    if (String(selectedBUId || '') !== String(area.businessUnit._id)) skipClearRef.current = true;
    const flyToCenter = (c) => setTimeout(() => {
      try {
        if (map?.getContainer()?.isConnected) map.flyTo([c.lat, c.lng], 14, { duration: 1 });
      } catch { /* map already destroyed */ }
    }, 80);

    setSelectedBUId(area.businessUnit._id);
    setSearchLabel('');
    setTab('map');
    setEditingAreaId(area._id);
    setDrawnCircle(null);
    setDrawnPolygon(null);
    setCircleAnchor(null);
    if (area.type === 'radius' && area.center?.coordinates) {
      const center = { lng: area.center.coordinates[0], lat: area.center.coordinates[1] };
      setDrawnCircle({ center, radius: area.radiusMeters || 300 });
      setDrawMode(null);
      flyToCenter(center);
    } else if (area.type === 'polygon' && area.polygon?.length) {
      setDrawnPolygon(area.polygon);
      setDrawMode(null);
      const c = boundsCenter(area.polygon);
      if (c) flyToCenter(c);
    }
    toast('Area loaded on map. Change it and click Update.');
  };

  const handleDeleteArea = async (area) => {
    if (!window.confirm('Delete this service area?')) return;
    try {
      await serviceAreaAPI.remove(area._id);
      if (editingAreaId === area._id) clearDrawing();
      toast.success('Service area deleted');
      load();
    } catch {
      toast.error('Failed to delete');
    }
  };

  const handleToggle = async (area) => {
    try {
      await serviceAreaAPI.update(area._id, { isEnabled: !area.isEnabled });
      toast.success(area.isEnabled ? 'Area disabled' : 'Area enabled');
      load();
    } catch { toast.error('Failed'); }
  };

  // ── Render saved service areas ────────────────────────────────────────────
  const renderSavedAreas = () => areas.map((area) => {
    const options = {
      color: SAVED_AREA_COLOR,
      weight: 2,
      opacity: area.isEnabled ? 0.9 : 0.35,
      fillColor: SAVED_AREA_COLOR,
      fillOpacity: area.isEnabled ? 0.15 : 0.05,
    };
    if (area.type === 'radius' && area.center?.coordinates) {
      return (
        <Circle key={area._id}
          center={[area.center.coordinates[1], area.center.coordinates[0]]}
          radius={area.radiusMeters}
          pathOptions={options}
        />
      );
    }
    if (area.type === 'polygon' && area.polygon?.length) {
      return (
        <Polygon key={area._id} positions={toLatLngArray(area.polygon)} pathOptions={options} />
      );
    }
    return null;
  });

  const mapCenter = buCenter ? [buCenter.lat, buCenter.lng] : DEFAULT_CENTER;

  /* ═══════════════════════════════ RENDER ═══════════════════════════════════ */
  return (
    <div
      className={`flex flex-col gap-0 bg-white min-w-0 ${isFullScreen ? 'fixed inset-0 z-[1200]' : 'h-[calc(100dvh-132px)] sm:h-[calc(100vh-112px)]'}`}
    >

      {/* ── TOP BAR ──────────────────────────────────────────────────────── */}
      <div className="bg-white border-b border-slate-100 px-3 sm:px-5 py-3 flex items-center gap-2 sm:gap-3 flex-wrap shrink-0">

        {/* BU select */}
        <div className="relative w-full sm:w-auto sm:min-w-64 lg:min-w-72">
          <select
            value={selectedBUId}
            onChange={e => setSelectedBUId(e.target.value)}
            className={`w-full h-10 pl-4 pr-9 rounded-xl border text-sm font-semibold appearance-none outline-none cursor-pointer transition-all
              ${selectedBUId
                ? 'border-orange-400 text-slate-800 bg-orange-50'
                : 'border-slate-200 text-slate-500 bg-white hover:border-slate-300'}`}
          >
            <option value="">— Select Business Unit —</option>
            {bus.map(b => (
              <option key={b._id} value={b._id}>
                {b.name}{b.subArea ? ` · ${b.subArea}` : ''}{b.pincode ? ` (${b.pincode})` : ''}
              </option>
            ))}
          </select>
          <svg className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
            width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="M6 9l6 6 6-6"/>
          </svg>
        </div>

        {/* Map search */}
        <div className="relative w-full sm:w-auto sm:min-w-72 lg:min-w-80 flex-1 sm:flex-none">
          <div className="flex items-center gap-2 h-10 px-3 rounded-xl border border-slate-200 bg-white focus-within:border-orange-400 transition-all">
            <Search size={15} className="text-slate-400 shrink-0"/>
            <input
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter' && searchResults[0]) goToPlace(searchResults[0]);
                if (e.key === 'Escape') setSearchOpen(false);
              }}
              onFocus={() => { if (searchResults.length) setSearchOpen(true); }}
              placeholder="Search area, city or pincode..."
              className="flex-1 min-w-0 bg-transparent text-sm outline-none text-slate-700 placeholder:text-slate-400"
            />
            {searchLoading && <Loader2 size={14} className="animate-spin text-orange-500 shrink-0"/>}
          </div>

          {searchOpen && searchResults.length > 0 && (
            <div className="absolute z-[1000] top-11 left-0 right-0 bg-white border border-slate-200 rounded-xl shadow-xl max-h-64 overflow-auto">
              {searchResults.map((place, idx) => (
                <button
                  key={`${place.lat}-${place.lng}-${idx}`}
                  onClick={() => goToPlace(place)}
                  className="w-full text-left px-3 py-2.5 hover:bg-orange-50 border-b border-slate-100 last:border-0"
                >
                  <div className="text-xs font-semibold text-slate-700 truncate">{place.name}</div>
                  <div className="text-[10px] text-slate-400 font-mono">
                    {place.lat.toFixed(4)}, {place.lng.toFixed(4)}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* BU info chip */}
        {selectedBU && (
          <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-slate-600">
            <div className="w-2 h-2 rounded-full bg-green-500"/>
            <span className="font-semibold">{selectedBU.area}</span>
            {selectedBU.subArea && <><span className="text-slate-300">›</span><span className="text-orange-600 font-semibold">{selectedBU.subArea}</span></>}
            {selectedBU.pincode && <span className="font-mono text-slate-400">({selectedBU.pincode})</span>}
          </div>
        )}

        {searchLabel && !selectedBU && (
          <div className="flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-semibold border bg-blue-50 border-blue-200 text-blue-700">
            <Search size={12}/>
            {searchLabel}
          </div>
        )}

        <div className="flex-1"/>

        {/* Draw tools */}
        {selectedBUId && (
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                clearDrawing();
                setDrawMode(drawMode === 'circle' ? null : 'circle');
              }}
              className={`h-9 px-3.5 rounded-xl border text-xs font-bold transition-all
                ${drawMode === 'circle'
                  ? 'bg-blue-500 border-blue-500 text-white shadow-sm'
                  : 'bg-white border-slate-200 text-slate-600 hover:border-blue-300'}`}
            >
              ⭕ Circle
            </button>
            <button
              onClick={() => {
                clearDrawing();
                setDrawMode(drawMode === 'polygon' ? null : 'polygon');
              }}
              className={`h-9 px-3.5 rounded-xl border text-xs font-bold transition-all
                ${drawMode === 'polygon'
                  ? 'bg-blue-500 border-blue-500 text-white shadow-sm'
                  : 'bg-white border-slate-200 text-slate-600 hover:border-blue-300'}`}
            >
              🔷 Polygon
            </button>
          </div>
        )}

        {/* Save / Clear */}
        {hasDrawing && (
          <div className="flex items-center gap-2">
            <button onClick={handleSave} disabled={saving}
              className="h-9 px-4 bg-green-500 hover:bg-green-600 disabled:opacity-60 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5">
              <CheckCircle size={14}/> {saving ? 'Saving…' : (editingAreaId ? 'Update Area' : 'Save Area')}
            </button>
            <button onClick={clearDrawing}
              className="h-9 px-3 bg-red-50 hover:bg-red-100 text-red-500 border border-red-200 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5">
              <XCircle size={14}/> {editingAreaId ? 'Cancel Edit' : 'Clear'}
            </button>
          </div>
        )}

        {/* Hostels toggle */}
        <button
          onClick={() => setShowHostels(s => !s)}
          className={`h-9 px-3.5 rounded-xl border text-xs font-semibold transition-all flex items-center gap-1.5
            ${showHostels
              ? 'bg-orange-50 border-orange-300 text-orange-600'
              : 'bg-white border-slate-200 text-slate-500 hover:border-slate-300'}`}
        >
          {showHostels ? <Eye size={14}/> : <EyeOff size={14}/>}
          PG / Hostels
        </button>

        {/* Map / List tab */}
        <div className="flex items-center bg-slate-100 rounded-xl p-0.5">
          {['map', 'list'].map(t => (
            <button key={t} onClick={() => setTab(t)}
              className={`h-8 px-4 rounded-[10px] text-xs font-bold capitalize transition-all
                ${tab === t ? 'bg-white text-slate-700 shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}>
              {t === 'map' ? '🗺 Map' : '📋 List'}
            </button>
          ))}
        </div>

        <button
          onClick={() => setIsFullScreen(v => !v)}
          className="h-9 px-3.5 rounded-xl border border-slate-200 bg-white text-slate-600 hover:border-orange-300 hover:text-orange-600 text-xs font-semibold transition-all flex items-center gap-1.5"
          title={isFullScreen ? 'Exit full screen (Esc)' : 'Full screen map'}
        >
          {isFullScreen ? <Minimize2 size={14}/> : <Maximize2 size={14}/>}
          {isFullScreen ? 'Exit Full Screen' : 'Full Screen'}
        </button>
      </div>

      {/* ── Instruction strip ────────────────────────────────────────────── */}
      {tab === 'map' && (
        <div className={`px-5 py-2 text-xs font-medium flex items-center gap-2 shrink-0 transition-colors
          ${drawMode
            ? 'bg-blue-500 text-white'
            : selectedBUId
              ? 'bg-green-50 border-b border-green-100 text-green-700'
              : 'bg-amber-50 border-b border-amber-100 text-amber-700'}`}>
          <Info size={13}/>
          {drawMode === 'circle'
            ? 'Click the centre, then click the edge to set the radius'
            : drawMode === 'polygon'
              ? 'Click points to mark the boundary. Double-click to finish.'
              : selectedBUId
                ? buHasLocation
                  ? `Showing "${selectedBU?.name}" on the map. PG/hostel dots are live. Click ⭕ Circle or 🔷 Polygon to draw a service area.`
                  : `"${selectedBU?.name}" has no map location. Go to Business Units → Edit → set Latitude/Longitude.`
                : 'Select a Business Unit, or search any area above to jump the map there'}
        </div>
      )}

      {/* ── MAP VIEW ─────────────────────────────────────────────────────── */}
      {tab === 'map' && (
        <div className="flex-1 relative overflow-hidden">
          <MapContainer
            center={mapCenter}
            zoom={buHasLocation || searchLabel ? 16 : 13}
            style={{ width: '100%', height: '100%' }}
            scrollWheelZoom
          >
            {/* OpenStreetMap tiles — no API key, no billing */}
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />

            <MapBridge
              onReady={setMap}
              onZoom={setZoom}
              onMapClick={handleMapClick}
              onMapDoubleClick={handleMapDoubleClick}
            />
            <FitToArea center={buCenter} />

            {/* Saved service areas */}
            {renderSavedAreas()}

            {/* Drawing preview */}
            {circleAnchor && <CircleMarker center={[circleAnchor.lat, circleAnchor.lng]} radius={6} pathOptions={BLUE} />}
            {drawnCircle && drawnCircle.radius > 0 && (
              <Circle
                center={[drawnCircle.center.lat, drawnCircle.center.lng]}
                radius={drawnCircle.radius}
                pathOptions={BLUE}
              />
            )}
            {drawnPolygon?.length > 0 && (
              <Polygon positions={toLatLngArray(drawnPolygon)} pathOptions={BLUE} />
            )}

            {/* Real PG / hostel blue dots */}
            {showHostels && hostelPins.map((pin, i) => (
              <Marker key={`${pin.lat}-${pin.lng}-${i}`} position={[pin.lat, pin.lng]} icon={hostelDotIcon}>
                <Popup>
                  <div style={{ minWidth: '140px' }}>
                    <p style={{ fontWeight: '700', fontSize: '13px', color: '#1e293b', margin: '0 0 3px' }}>
                      🔵 {pin.name}
                    </p>
                    <p style={{ fontSize: '11px', color: '#64748b', margin: 0 }}>
                      PG / Hostel · {pin.source || 'OpenStreetMap'}
                    </p>
                  </div>
                </Popup>
                {zoom >= 16 && (
                  <Tooltip direction="top" offset={[0, -10]} opacity={0.95}>
                    {pin.name}
                  </Tooltip>
                )}
              </Marker>
            ))}
          </MapContainer>

          {/* Drawing result */}
          {hasDrawing && (
            <div className="absolute bottom-4 left-4 bg-white rounded-xl shadow-lg border border-slate-100 px-4 py-2.5 text-xs font-medium text-slate-700 flex items-center gap-2 z-[500]">
              <div className="w-2.5 h-2.5 rounded-full bg-blue-500"/>
              {drawnCircle
                ? `Circle · ${drawnCircle.radius}m radius`
                : `Polygon · ${drawnPolygon?.length || 0} points`}
              <span className="text-slate-400">— Click Save Area</span>
            </div>
          )}

          {/* Legend */}
          {showHostels && buCenter && (hostelPins.length > 0 || hostelsLoading) && (
            <div className="absolute bottom-4 right-4 bg-white/95 rounded-xl shadow-lg border border-slate-100 px-4 py-3 space-y-1.5 z-[500]">
              <div className="flex items-center gap-2 text-xs text-slate-600">
                <div className="w-3.5 h-3.5 rounded-full bg-blue-600 border-2 border-white shadow-sm"/>
                <span>PGs / Hostels · OpenStreetMap</span>
              </div>
              <p className="text-xs text-slate-400 pt-0.5">
                {hostelsLoading ? 'Loading nearby PGs / Hostels...' : `${hostelPins.length} PGs / Hostels · zoom in for names`}
              </p>
            </div>
          )}
        </div>
      )}

      {/* ── LIST VIEW ────────────────────────────────────────────────────── */}
      {tab === 'list' && (() => {
        const needle = listQ.trim().toLowerCase();
        const filtered = areas.filter((a) => {
          if (listStatus === 'active' && !a.isEnabled) return false;
          if (listStatus === 'inactive' && a.isEnabled) return false;
          if (!needle) return true;
          return [a.businessUnit?.name, a.type, a.radiusMeters, a.polygon?.length].some((v) => String(v ?? '').toLowerCase().includes(needle));
        });
        const total = filtered.length;
        const totalPages = Math.max(1, Math.ceil(total / listPageSize));
        const safePage = Math.min(listPage, totalPages);
        const paged = filtered.slice((safePage - 1) * listPageSize, safePage * listPageSize);
        return (
        <div className="flex-1 overflow-y-auto bg-white">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between p-4 border-b border-slate-100">
            <div className="flex flex-col sm:flex-row gap-2 sm:items-center flex-1">
              <SearchInput value={listQ} onChange={(v) => { setListQ(v); setListPage(1); }} placeholder="Search business unit / type..." className="sm:w-72" />
              <select value={listStatus} onChange={(e) => { setListStatus(e.target.value); setListPage(1); }} className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">
                <option value="">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option>
              </select>
            </div>
            <p className="text-xs text-slate-400">{total} saved service area{total !== 1 ? 's' : ''}</p>
          </div>
          {paged.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 gap-2">
              <p className="text-slate-400 text-sm font-medium">No service areas saved yet</p>
              <p className="text-slate-400 text-xs">Switch to 🗺 Map tab → select a BU → draw → save</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-50">
              {paged.map((area, i) => (
                <div key={area._id} className="flex items-center flex-wrap gap-2 sm:gap-4 px-3 sm:px-5 py-3 sm:py-4 hover:bg-slate-50 transition-colors">
                  <div className="w-3 h-3 rounded-full shrink-0 border-2"
                    style={{ background: SAVED_AREA_COLOR + '25',
                             borderColor: SAVED_AREA_COLOR }}/>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-slate-700">{area.businessUnit?.name || '—'}</p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {area.type === 'radius'
                        ? `Circle · ${area.radiusMeters}m radius`
                        : `Polygon · ${area.polygon?.length} points`}
                    </p>
                  </div>
                  <Badge color={area.isEnabled ? 'green' : 'gray'}>
                    {area.isEnabled ? 'Active' : 'Inactive'}
                  </Badge>
                  <button onClick={() => handleEditArea(area)}
                    className="h-8 px-3 rounded-lg text-xs font-semibold border border-blue-100 bg-blue-50 text-blue-600 hover:bg-blue-100 transition-all">
                    Edit
                  </button>
                  <button onClick={() => handleToggle(area)}
                    className={`h-8 px-3 rounded-lg text-xs font-semibold border transition-all
                      ${area.isEnabled
                        ? 'bg-red-50 border-red-100 text-red-500 hover:bg-red-100'
                        : 'bg-green-50 border-green-100 text-green-600 hover:bg-green-100'}`}>
                    {area.isEnabled ? 'Disable' : 'Enable'}
                  </button>
                  <button onClick={() => handleDeleteArea(area)}
                    className="h-8 px-3 rounded-lg text-xs font-semibold border border-slate-200 bg-white text-slate-500 hover:bg-red-50 hover:text-red-500 hover:border-red-100 transition-all">
                    Delete
                  </button>
                </div>
              ))}
            </div>
          )}
          <div className="px-4 pb-4">
            <Pagination page={safePage} totalPages={totalPages} total={total} pageSize={listPageSize} onPageChange={setListPage} onPageSizeChange={setListPageSize} />
          </div>
        </div>
        );
      })()}

    </div>
  );
}
