"use client";
import { useState, useEffect, useMemo, useCallback } from 'react';
import MapComponent from '@/components/map/Map';
import Sidebar from '@/components/layout/Sidebar';
import { Search, MapPin, Menu, ChevronDown, ChevronUp, Car, Footprints, Bike, Navigation, X } from 'lucide-react';
import { locationsData, type LocationFeature } from '@/data/locations';
import { getLocations } from '@/app/actions/locations'; 
import { getAssetUrl } from '@/utils/assets';
import { landmarks, type Landmark } from '@/data/landmarks';

type PlaceResult = { id: string; center: [number, number]; text: string; place_name: string };
const normalize = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const placeKey = (place: PlaceResult) => place.center.map(value => value.toFixed(5)).join(',');
const DirectionsPage = () => {
  const [showPremap, setShowPremap] = useState(true);
  const [activeLandmarkSlug, setActiveLandmarkSlug] = useState<string | null>(null);
  const [openLandmark, setOpenLandmark] = useState<Landmark | null>(null);
  const [filter, setFilter] = useState('');
  const [managedLocations, setManagedLocations] = useState<LocationFeature[] | null>(null);
  useEffect(() => { 
    let active = true; 
    getLocations().then(rows => { 
      if (active && rows && rows.length > 0) {
        setManagedLocations(rows.map(row => ({ 
          id: row.id, 
          type: 'Feature', 
          properties: { 
            nombre: row.name, 
            categoria: row.category, 
            imagen: row.imagePath || undefined 
          }, 
          geometry: { 
            type: 'Point', 
            coordinates: [row.longitude, row.latitude] 
          } 
        }))); 
      }
    }).catch(() => {}); 
    return () => { active = false; }; 
  }, []);
  const publicLocations = (managedLocations && managedLocations.length > 0) ? managedLocations : locationsData.features;
  const [selectedName, setSelectedName] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  useEffect(() => {
    const wide = window.matchMedia('(min-width: 768px) and (min-height: 520px)');
    const sync = () => setIsPanelOpen(wide.matches);
    sync();
    wide.addEventListener('change', sync);
    return () => wide.removeEventListener('change', sync);
  }, []);

  const [searchMode, setSearchMode] = useState<'explore' | 'directions'>('explore');
  const [originLocation, setOriginLocation] = useState<[number, number] | null>(null);
  const [destination, setDestination] = useState<[number, number] | null>(null);
  const [searchResults, setSearchResults] = useState<PlaceResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [choosingPoint, setChoosingPoint] = useState(false);
  const [routeUnavailable, setRouteUnavailable] = useState(false);

  const [transportMode, setTransportMode] = useState<'driving' | 'walking' | 'cycling'>('driving');
  const [routeStats, setRouteStats] = useState<{ driving: {duration:number}; walking: {duration:number}; cycling: {duration:number} } | null>(null);

  const categories = Array.from(new Set(publicLocations.map((f: LocationFeature) => f.properties.categoria))).filter(Boolean) as string[];

  const filteredLocations = publicLocations.filter((feature: LocationFeature) => {
    const matchesSearch = feature.properties.nombre.toLowerCase().includes(filter.toLowerCase());
    const matchesCategory = selectedCategory 
      ? feature.properties.categoria?.toLowerCase().trim() === selectedCategory.toLowerCase().trim() 
      : true;
    return matchesSearch && matchesCategory;
  }).sort((a: LocationFeature, b: LocationFeature) => {
    const isLandmark = (feature: LocationFeature) => landmarks.some((landmark) =>
      landmark.poiName.toLowerCase().trim() === feature.properties.nombre.toLowerCase().trim()
    );
    return Number(isLandmark(b)) - Number(isLandmark(a));
  });

  useEffect(() => {
    const query = filter.trim();
    if (searchMode !== 'directions' || query.length < 3) {
      setSearching(false);
      setSearchResults([]);
      return;
    }
    const terms = normalize(query).split(/[\s,]+/).filter(Boolean);
    const knownPlaces: PlaceResult[] = publicLocations.filter(place => {
      const name = normalize(place.properties.nombre);
      return terms.every(term => name.includes(term));
    }).slice(0, 5).map(place => ({
      id: `showroom:${place.id}`,
      center: place.geometry.coordinates,
      text: place.properties.nombre,
      place_name: place.properties.categoria ?? "Lugar registrado en Livigno",
    }));
    setSearchResults(knownPlaces);
    const token = process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN;
    if (!token) { setSearching(false); return; }
    const controller = new AbortController();
    const params = new URLSearchParams({
      access_token: token, q: query, format: 'v5', country: 'pe', limit: '8',
      proximity: '-77.10136,-12.075601', language: 'es',
    });
    setSearching(true);
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`https://api.mapbox.com/search/geocode/v6/forward?${params}`, {
          signal: controller.signal,
        });
        if (!response.ok) return;
        const data = await response.json() as { features?: PlaceResult[] };
        if (!controller.signal.aborted) {
          const unique = new Map<string, PlaceResult>();
          for (const place of [...knownPlaces, ...(data.features || [])]) {
            const key = placeKey(place);
            if (!unique.has(key)) unique.set(key, place);
          }
          setSearchResults([...unique.values()]);
        }
      } catch { /* The known locations and map picker remain available. */ }
      finally { if (!controller.signal.aborted) setSearching(false); }
    }, 450);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [filter, publicLocations, searchMode]);

  function selectMapOrigin(coords: [number, number]) {
    setChoosingPoint(false);
    setOriginLocation(coords);
    setDestination(null);
    setSelectedName('Punto en el mapa');
    setActiveLandmarkSlug(null);
    setFilter('');
  }

  const handleLocationSelect = (coords: [number, number], name?: string, fromList = false) => {
    setChoosingPoint(false);
    if (name) setSelectedName(name);
    
    if (searchMode === 'explore') {
        setDestination(coords);
        setOriginLocation(null); 
    } else {
        setOriginLocation(coords);
        setDestination(null); 
    }

    if (name) {
      const match = landmarks.find(
        (l) => l.name.toLowerCase() === name.toLowerCase() || l.poiName.toLowerCase() === name.toLowerCase()
      );
      if (match) {
        setActiveLandmarkSlug(match.slug);
      }
    }
    
    if (fromList && window.innerWidth < 768) {
        setIsPanelOpen(false);
    } else {
        setIsPanelOpen(true);
    }
  };

  const handleRouteCalculated = useCallback((stats: any | null) => {
    setRouteStats(prev => {
        if (JSON.stringify(prev) === JSON.stringify(stats)) return prev;
        return stats;
    });
  }, []);

  const formatDuration = (seconds: number) => {
    if (!seconds) return '';
    const mins = Math.round(seconds / 60);
    return `${mins} min`;
  };

  return (
    <div className="w-full h-full relative overflow-hidden bg-gray-200">
        {showPremap && (
          <div className="premap-intro z-[100] bg-black" role="dialog" aria-modal="true" aria-label="Introducción al mapa">
            <video
              className="absolute inset-0 h-full w-full object-contain"
              src={getAssetUrl('videos/premapa.mp4')}
              autoPlay
              muted
              playsInline
              onEnded={() => setShowPremap(false)}
              onError={() => setShowPremap(false)}
            />
            <button
              type="button"
              onClick={() => setShowPremap(false)}
              className="absolute bottom-4 right-4 rounded-full bg-white/90 px-6 py-3 text-sm font-semibold text-gray-900 shadow-lg"
            >
              Ingresar al mapa
            </button>
          </div>
        )}

        <div inert={showPremap} className="absolute inset-0">
        {choosingPoint && !isPanelOpen && (
          <button type="button" onClick={() => { setChoosingPoint(false); setIsPanelOpen(true); }}
            className="absolute left-1/2 top-4 z-40 -translate-x-1/2 rounded-lg bg-white px-3 py-2 text-sm font-medium text-gray-900 shadow">
            Toca tu punto de partida · Cancelar
          </button>
        )}
        <div className="absolute inset-0 z-0">
             <MapComponent 
                destination={destination}
                origin={originLocation}
                onMarkerClick={(coords, name) => {
                    handleLocationSelect(coords, name);
                    setIsPanelOpen(true);
                }}
                transportMode={transportMode}
                onRouteCalculated={handleRouteCalculated}
                onRouteUnavailable={setRouteUnavailable}
                onMapPointSelect={choosingPoint ? selectMapOrigin : undefined}
                landmarks={landmarks}
                activeLandmarkSlug={activeLandmarkSlug}
                onLandmarkActiveChange={(slug, active) => setActiveLandmarkSlug(active ? slug : null)}
                onLandmarkSelect={(landmark) => handleLocationSelect(landmark.coordinates, landmark.name)}
                onLandmarkOpen={(slug) => setOpenLandmark(landmarks.find((landmark) => landmark.slug === slug) || null)}
                locations={filteredLocations}
                padding={useMemo(() => {
                    // Only push map on desktop where panel is sidebar
                    const isDesktop = typeof window !== 'undefined' && window.innerWidth >= 768; 
                    return { 
                        top: 0, 
                        bottom: 0, 
                        left: (isPanelOpen && isDesktop) ? 480 : 0, 
                        right: 0 
                    };
                }, [isPanelOpen])}
             />
        </div>

        {/* Top Left Controls Container */}
        <div 
            className={`fixed top-6 left-6 z-30 items-center gap-4 pointer-events-none ${isPanelOpen ? 'hidden md:flex' : 'flex'}`}
            style={{ top: 'calc(1.5rem + env(safe-area-inset-top))', left: 'calc(1.5rem + env(safe-area-inset-left))' }}
        >
            <button 
                onClick={() => setIsSidebarOpen(true)}
                className="p-2 text-white bg-brand-primary rounded-full hover:bg-brand-dark-orange transition-colors cursor-pointer shadow-lg pointer-events-auto"
            >
                <Menu size={24} />
            </button>
            
            {/* Page Title - Outside Panel */}
            <h1 className="text-2xl font-secondary font-bold text-gray-900 bg-white/90 backdrop-blur-sm px-6 py-2 rounded-full shadow-md pointer-events-auto">
                Direcciones
            </h1>
        </div>

        {/* Top Right Controls - Travel Modes & Info */}
        <div 
            className={`fixed top-6 right-16 z-30 flex-col gap-4 items-end pointer-events-none ${isPanelOpen ? 'hidden md:flex' : 'flex'}`}
            style={{ top: 'calc(1.5rem + env(safe-area-inset-top))', right: 'calc(4rem + env(safe-area-inset-right))' }}
        >
            <div className="flex flex-col gap-2">
                <button 
                    onClick={() => setTransportMode('driving')}
                    className={`flex items-center gap-2 px-4 py-2 rounded-full shadow-lg transition-all pointer-events-auto ${transportMode === 'driving' ? 'bg-brand-orange text-white scale-105' : 'bg-white text-gray-600 hover:bg-gray-50'}`}
                    title="Auto"
                >
                    <Car size={20} />
                    {routeStats && <span className="text-xs font-bold">{formatDuration(routeStats.driving.duration)}</span>}
                </button>
                <button 
                    onClick={() => setTransportMode('walking')}
                    className={`flex items-center gap-2 px-4 py-2 rounded-full shadow-lg transition-all pointer-events-auto ${transportMode === 'walking' ? 'bg-brand-orange text-white scale-105' : 'bg-white text-gray-600 hover:bg-gray-50'}`}
                    title="Caminar"
                >
                    <Footprints size={20} />
                    {routeStats && <span className="text-xs font-bold">{formatDuration(routeStats.walking.duration)}</span>}
                </button>
                <button 
                    onClick={() => setTransportMode('cycling')}
                    className={`flex items-center gap-2 px-4 py-2 rounded-full shadow-lg transition-all pointer-events-auto ${transportMode === 'cycling' ? 'bg-brand-orange text-white scale-105' : 'bg-white text-gray-600 hover:bg-gray-50'}`}
                    title="Bicicleta"
                >
                    <Bike size={20} />
                    {routeStats && <span className="text-xs font-bold">{formatDuration(routeStats.cycling.duration)}</span>}
                </button>
            </div>
        </div>
        
        <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />

        {openLandmark && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/80 p-4" role="dialog" aria-modal="true" aria-label={`Video: ${openLandmark.name}`}>
            <button
              type="button"
              onClick={() => setOpenLandmark(null)}
              className="absolute right-5 top-5 rounded-full bg-white/90 p-3 text-gray-900 shadow-lg"
              aria-label="Cerrar video"
            >
              <X size={22} />
            </button>
            <video
              className="max-h-full max-w-full rounded-xl bg-black"
              src={getAssetUrl(openLandmark.video)}
              poster={getAssetUrl(openLandmark.poster)}
              controls
              autoPlay
              playsInline
            />
          </div>
        )}

        {/* Floating Toggle Button - Mobile Only (Visible when panel closed) */}
        {!isPanelOpen && (
             <div className="fixed bottom-8 left-1/2 -translate-x-1/2 z-20 md:hidden pointer-events-auto">
                <button
                    onClick={() => setIsPanelOpen(true)}
                    className="flex items-center gap-2 bg-brand-orange text-white px-5 py-2.5 rounded-full shadow-lg hover:bg-brand-dark-orange transition-colors"
                >
                    <ChevronUp size={20} />
                    <span className="font-bold text-sm">Ver Panel</span>
                </button>
             </div>
        )}

        {/* Floating Bottom Panel (Console) */}
        <div 
            className={`fixed bottom-0 md:bottom-6 left-0 md:left-6 w-full md:w-[450px] bg-white md:rounded-2xl shadow-2xl z-20 flex flex-col transition-all duration-500 ease-in-out h-full md:h-auto md:max-h-[70%] ${isPanelOpen ? 'translate-y-0 pointer-events-auto' : 'translate-y-full md:translate-y-[calc(100%-180px)] opacity-100 pointer-events-none md:pointer-events-auto'}`}
        >
             
             {/* Handler / Header Area */}
             <div 
                className="p-4 border-b border-gray-100 flex flex-col gap-4 cursor-pointer bg-white md:rounded-t-2xl pointer-events-auto select-none"
                onClick={(e) => {
                    // Prevent toggling when clicking inputs or buttons
                    if ((e.target as HTMLElement).tagName === 'INPUT' || (e.target as HTMLElement).closest('button')) return;
                    setIsPanelOpen(!isPanelOpen); 
                }}
             >
                {/* Header Content */}
                <div className="flex flex-col gap-2 w-full">
                    
                    {/* Close Handle / Arrow - Top Center (User Request) */}
                    <div className="w-full flex justify-end md:justify-center pb-1">
                        <button 
                            type="button"
                            className="text-gray-400 hover:text-brand-orange p-1 transition-colors cursor-pointer pointer-events-auto"
                            onClick={(e) => {
                                e.stopPropagation();
                                setIsPanelOpen(!isPanelOpen);
                            }}
                            aria-label={isPanelOpen ? "Cerrar panel" : "Abrir panel"}
                        >
                            <span className="md:hidden">{isPanelOpen ? <X size={24} /> : <ChevronUp size={24} />}</span>
                            <span className="hidden md:block">{isPanelOpen ? <ChevronDown size={24} /> : <ChevronUp size={24} />}</span>
                        </button>
                    </div>

                    {/* Active Selection Capsule OR Clear Button */}
                    {(selectedName || filter || originLocation || destination) && (
                        <div className="flex justify-end">
                            {selectedName ? (
                                <button
                                    onClick={() => {
                                        setFilter('');
                                        setOriginLocation(null);
                                        if (searchMode === 'directions') setDestination(null);
                                        if (searchMode === 'explore') setDestination(null);
                                        else setOriginLocation(null);
                                        setSearchResults([]);
                                        setRouteStats(null);
                                        setSelectedName(null);
                                        setActiveLandmarkSlug(null);
                                    }}
                                    className="flex items-center gap-2 text-xs font-semibold text-white bg-brand-orange hover:bg-brand-dark-orange transition-colors px-3 py-1.5 rounded-full shadow-md"
                                >
                                    <MapPin size={12} className="fill-current" />
                                    {selectedName}
                                    <div className="bg-white/20 rounded-full p-0.5 ml-1 hover:bg-white/30">
                                        <X size={12} />
                                    </div>
                                </button>
                            ) : (
                                <button
                                    onClick={() => {
                                        setFilter('');
                                        setOriginLocation(null);
                                        if (searchMode === 'directions') setDestination(null);
                                        if (searchMode === 'explore') setDestination(null);
                                        else setOriginLocation(null);
                                        setSearchResults([]);
                                        setRouteStats(null);
                                        setSelectedName(null);
                                        setActiveLandmarkSlug(null);
                                    }}
                                    className="flex items-center gap-1 text-xs font-medium text-gray-500 hover:text-brand-orange transition-colors px-2 py-1 rounded-full hover:bg-gray-100"
                                >
                                    <X size={14} />
                                    Limpiar selección
                                </button>
                            )}
                        </div>
                    )}

                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 w-full">
                        {/* Mode Tabs */}
                        <div className="flex bg-gray-100 rounded-lg p-1 shrink-0 self-start md:self-center">
                            <button
                                onClick={() => { setSearchMode('explore'); setChoosingPoint(false); setFilter(''); setIsPanelOpen(true); }}
                                className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all ${searchMode === 'explore' ? 'bg-white text-brand-orange shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                            >
                                Explorar
                            </button>
                            <button
                                onClick={() => { setSearchMode('directions'); setFilter(''); setIsPanelOpen(true); }}
                                className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all ${searchMode === 'directions' ? 'bg-white text-brand-orange shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                            >
                                Cómo llegar
                            </button>
                        </div>

                        
                        {/* Search - Inline with subtitle */}
                        <div className="relative flex-1 w-full md:max-w-md">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-brand-orange" size={16} />
                            <input 
                                type="text" 
                                placeholder={searchMode === 'explore' ? "Buscar lugares cercanos..." : "Ingresa tu ubicación..."}
                                value={filter}
                                onFocus={() => setIsPanelOpen(true)}
                                onChange={(e) => {
                                    setFilter(e.target.value);
                                    if (!isPanelOpen) setIsPanelOpen(true);
                                }}
                                className="w-full bg-gray-50 text-gray-900 placeholder:text-gray-500 border border-gray-200 rounded-lg pl-9 pr-4 py-2 text-sm focus:outline-none focus:border-brand-orange transition-colors"
                            />
                        </div>
                    </div>
                </div>
             </div>

             {searchMode === 'directions' && (
               <div className="flex items-center gap-3 bg-white px-4 py-2 text-sm text-gray-800">
                 <button type="button" aria-pressed={choosingPoint}
                   onClick={() => {
                     setChoosingPoint(!choosingPoint);
                     if (!choosingPoint && window.innerWidth < 768) setIsPanelOpen(false);
                   }}
                   className="rounded-lg border border-gray-300 px-3 py-2 font-medium text-gray-900">
                   {choosingPoint ? 'Cancelar selección' : 'Elegir punto en el mapa'}
                 </button>
                 {choosingPoint && <span role="status">Toca tu punto de partida.</span>}
                 {routeUnavailable && !choosingPoint && <span role="status">Sin ruta para este modo. Prueba cerca de una vía.</span>}
               </div>
             )}
             {/* Content (Scrollable) */}
             <div className="flex-1 flex flex-col overflow-hidden bg-white md:rounded-b-2xl">
                {searchMode === 'explore' && (
                    <div className="p-4 pb-2 space-y-3 shrink-0 bg-white border-b border-gray-100">
                        {/* Categories - Horizontal Scroll */}
                        <div className="flex gap-2 pb-2 overflow-x-auto scrollbar-thin">
                            <button 
                                onClick={() => { setSelectedCategory(null); setIsPanelOpen(true); }}
                                className={`px-4 py-1.5 rounded-full text-xs font-medium text-center transition-colors whitespace-nowrap shrink-0 ${!selectedCategory ? 'bg-brand-orange text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
                            >
                                Todos
                            </button>
                            {categories.map((cat) => (
                                <button 
                                    key={cat}
                                    onClick={() => { setSelectedCategory(cat); setIsPanelOpen(true); }}
                                    className={`px-4 py-1.5 rounded-full text-xs font-medium text-center transition-colors whitespace-nowrap shrink-0 ${selectedCategory === cat ? 'bg-brand-orange text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
                                    title={cat}
                                >
                                    {cat}
                                </button>
                            ))}
                        </div>
                    </div>
                )}

                <div className="flex-1 overflow-y-auto p-4 pt-4 space-y-2">
                    {searchMode === 'explore' ? (
                        filteredLocations.length > 0 ? (
                            filteredLocations.map((feature: any) => (
                                <div 
                                    key={feature.id || feature.properties.nombre} 
                                    onClick={() => handleLocationSelect(feature.geometry.coordinates, feature.properties.nombre, true)}
                                    className={`p-3 rounded-lg border transition-all cursor-pointer group flex items-start gap-3 ${
                                        selectedName === feature.properties.nombre 
                                            ? 'border-brand-orange bg-[#efdec6]/40 shadow-sm ring-1 ring-brand-orange/30' 
                                            : 'border-gray-100 hover:border-brand-orange/30 hover:bg-[#efdec6]/30'
                                    }`}
                                >
                                    <div className="w-10 h-10 rounded-full bg-white p-1.5 shadow-sm border border-gray-100 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                                        {feature.properties.imagen ? (
                                            <img 
                                                src={getAssetUrl(feature.properties.imagen)} 
                                                alt={feature.properties.nombre}
                                                className="w-full h-full object-contain"
                                                onError={(e) => e.currentTarget.style.display = 'none'}
                                            />
                                        ) : (
                                            <MapPin size={20} className="text-gray-400 group-hover:text-brand-orange" />
                                        )}
                                    </div>
                                    <div>
                                        <h3 className="text-sm font-bold text-gray-800">{feature.properties.nombre}</h3>
                                        <p className="text-xs text-brand-orange font-medium">{feature.properties.categoria}</p>
                                    </div>
                                </div>
                            ))
                        ) : (
                            <div className="text-center py-10 text-gray-400 text-sm">
                                No se encontraron resultados
                            </div>
                        )
                    ) : (
                        // Search Results for Directions
                        searchResults.length > 0 ? (
                            searchResults.map((feature) => (
                                <div 
                                    key={feature.id} 
                                    onClick={() => handleLocationSelect(feature.center, feature.text, true)}
                                    className="p-3 rounded-lg border border-gray-100 hover:border-brand-orange/30 hover:bg-[#efdec6]/30 transition-all cursor-pointer group flex items-start gap-3"
                                >
                                    <div className="p-2 rounded bg-[#efdec6] text-brand-orange transition-colors">
                                        <Navigation size={18} />
                                    </div>
                                    <div>
                                        <h3 className="text-sm font-bold text-gray-800">{feature.text}</h3>
                                        <p className="text-xs text-brand-orange font-medium truncate max-w-[250px]">{feature.place_name}</p>
                                    </div>
                                </div>
                            ))
                        ) : filter.length > 2 ? (
                            <div className="text-center py-10 text-gray-400 text-sm">
                                {searching ? 'Buscando…' : 'Sin resultados. Prueba con calle y distrito, o elige un punto en el mapa.'}
                            </div>
                        ) : (
                             <div className="text-center py-10 text-gray-400 text-sm">
                                Ingresa una calle y distrito o elige un punto del mapa
                            </div>
                        )
                    )}
                </div>
             </div>
        </div>

        </div>
    </div>
  );
};
export default DirectionsPage;
