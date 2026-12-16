"use client";
import { useState, useRef, useEffect } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, Share2, X, MoreVertical, Menu, Ruler, Bed, Bath, PanelRightOpen, Rotate3d, ImageIcon, ChevronLeft, ChevronRight, Mail } from 'lucide-react';
import { floorsData, UnitStatusString } from '@/data/floors';
import Sidebar from '@/components/layout/Sidebar';
import RequestInfoModal from '@/components/modals/RequestInfoModal';
import { typologyGalleryAssetRoot, typologyPlanAssetRoot } from '@/data/typology-assets';
import LivignoGallery from '@/components/gallery/LivignoGallery';
import { preloadImages, preloadVideo } from '@/utils/preload';
import FullScreenToggle from '@/components/UI/FullScreenToggle';
import { getAssetUrl, assetManifest } from '@/utils/assets';
import BrochureModal from '@/components/modals/BrochureModal';
import { usePublicSettings, mergePublicUnit } from '@/hooks/usePublicSettings';

const UnitPage = () => {
  const params = useParams();
  const unitId = (params?.id as string) || '';
  const router = useRouter();
  const has360 = /^(?:[2-9]|1[0-6])0[123]$/.test(unitId);
  const open360 = () => router.push('/recorridos/' + unitId + '?ficha=' + unitId);
  const searchParams = useSearchParams();
  const requestedDuplexFloor = searchParams.get('nivel');
  const [brochure, setBrochure] = useState<{ unitId: string; url: string } | null>(null);
  const [isBrochureOpen, setIsBrochureOpen] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    setIsBrochureOpen(false);
    fetch(`/api/brochure/active?unitId=${encodeURIComponent(unitId)}`, { signal: controller.signal, cache: 'no-store' })
      .then(response => response.ok ? response.json() : null)
      .then(data => setBrochure(typeof data?.url === 'string' && data.url ? { unitId, url: data.url } : null))
      .catch(() => { if (!controller.signal.aborted) setBrochure(null); });
    return () => controller.abort();
  }, [unitId]);
  const brochureUrl = brochure?.unitId === unitId ? brochure.url : null;
  
  // Resolve Unit & Floor
  const floor = floorsData.find(f => f.units.some(u => u.id === unitId));
  const publicSettings = usePublicSettings();
  const originalUnit = floor?.units.find(u => u.id === unitId);
  const unit = originalUnit && mergePublicUnit(originalUnit, publicSettings);

  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isGalleryOpen, setIsGalleryOpen] = useState(false);
  
  const fromCatalog = searchParams.get('origen') === 'recorridos';
  const goBack = () => router.push(fromCatalog ? '/recorridos?unidad='+unitId : '/plantas/'+floor?.id);
  const [showDetails, setShowDetails] = useState(fromCatalog);
  const [notice, setNotice] = useState('');
  useEffect(() => {
    setShowDetails(fromCatalog || window.matchMedia('(min-width: 1280px)').matches);
  }, [fromCatalog, unitId]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 3000);
    return () => clearTimeout(timer);
  }, [notice]);
  const share = async () => {
    const url = window.location.origin + '/unidad/' + unitId + '?origen=recorridos';
    try {
      if (navigator.share) await navigator.share({ title: 'Livigno 555 · ' + unitId, url });
      else {
        await navigator.clipboard.writeText(url);
        setNotice('Enlace de la ficha copiado');
      }
    } catch (error) {
      if ((error as Error).name !== 'AbortError') setNotice(url);
    }
  };
  
  const [viewMode, setViewMode] = useState<'furnished' | 'unfurnished' | 'plans'>(() => unit?.hasFurnishedView ? 'furnished' : 'plans');
  
  // Duplex floor level support (Piso 1 / Piso 2)
  const isDuplex = unit?.assetId === 'T14' || unit?.subtitle === 'Dúplex' || unitId === '1601';
  const [duplexFloor, setDuplexFloor] = useState<1 | 2>(() => floor?.id === '17' ? 2 : 1);

  useEffect(() => {
    if (requestedDuplexFloor === '1' || requestedDuplexFloor === '2') {
      setDuplexFloor(Number(requestedDuplexFloor) as 1 | 2);
    }
  }, [requestedDuplexFloor]);

  // Transitions
  const [transitionVideo, setTransitionVideo] = useState<string | null>(null);
  const [isPlayingTransition, setIsPlayingTransition] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  const [isRequestModalOpen, setIsRequestModalOpen] = useState(false);
  const [isLoadingNav, setIsLoadingNav] = useState(false);
  
  // --- ASSET RESOLUTION HELPERS ---
  const getTransitionUrl = (assetId: string, type: string, floorNum?: 1 | 2) => {
    const activeFloor = floorNum ?? duplexFloor;
    if (isDuplex && activeFloor === 2) {
        const floor2Path = `${typologyPlanAssetRoot(assetId)}/transitions/${type}_2floor.mp4`;
        if (assetManifest.includes(floor2Path)) {
            return getAssetUrl(floor2Path);
        }
    }
    const floor1Path = `${typologyPlanAssetRoot(assetId)}/transitions/${type}_1floor.mp4`;
    if (isDuplex && activeFloor === 1 && assetManifest.includes(floor1Path)) {
        return getAssetUrl(floor1Path);
    }
    const relativePath = `${typologyPlanAssetRoot(assetId)}/transitions/${type}.mp4`;
    if (assetManifest.includes(relativePath)) {
        return getAssetUrl(relativePath);
    }
    return undefined;
  };

  const getUnitGalleryImages = (assetId: string, title?: string) => {
    // 1. Try Manifest First
    const specificImages = assetManifest
        .filter(path => path.includes(`${typologyGalleryAssetRoot(assetId)}/gallery/`));
    
    // Prioritize .webp images from manifest to avoid duplicate slides
    const webpImages = specificImages.filter(path => path.endsWith('.webp'));
    const finalImages = webpImages.length > 0 ? webpImages : specificImages;

    // 2. Dynamic Fallback (if manifest empty)
    if (finalImages.length === 0) {
        const dynamicImages = [];
        for (let i = 1; i <= 14; i++) {
             dynamicImages.push(`${typologyGalleryAssetRoot(assetId)}/gallery/${i}.webp`);
             dynamicImages.push(`${typologyGalleryAssetRoot(assetId)}/gallery/${i}.jpg`);
             dynamicImages.push(`${typologyGalleryAssetRoot(assetId)}/gallery/${i}.png`);
        }
        
        return dynamicImages.map(path => ({
            id: path,
            src: getAssetUrl(path),
            alt: `Galería de la unidad ${title || assetId}`
        }));
    }

    return finalImages.sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).map(path => ({
            id: path,
            src: getAssetUrl(path),
            alt: `Galería de la unidad ${title || assetId}`
    }));
  };

  const getStaticViewUrl = (assetId: string, type: 'furnished' | 'unfurnished' | 'plans', floorNum?: 1 | 2) => {
      const activeFloor = floorNum ?? duplexFloor;
      const typeKey = isDuplex && activeFloor === 2 ? `${type}_2floor` : type;
      const extensions = ['webp', 'jpg', 'jpeg', 'png'];
      const candidateKeys = [typeKey];
      if (typeKey === 'unfurnished') candidateKeys.push('deliverable');
      if (typeKey === 'unfurnished_2floor') candidateKeys.push('deliverable_2floor');

      for (const key of candidateKeys) {
          for (const ext of extensions) {
              const relativePath = `${typologyPlanAssetRoot(assetId)}/${key}.${ext}`;
              if (assetManifest.includes(relativePath)) {
                  return getAssetUrl(relativePath);
              }
          }
      }
      return undefined;
  };

  // Resolve which Asset ID to use
  const assetId = unit?.assetId || unitId || '';
  const unitGalleryImages = getUnitGalleryImages(assetId, unitId);

  // Transition mapping helper for all 6 bidirectional transition combinations
  const getTransitionName = (fromMode: string, toMode: string): string => {
      if (fromMode === 'furnished' && toMode === 'unfurnished') return 'furnished_to_unfurnished';
      if (fromMode === 'unfurnished' && toMode === 'furnished') return 'unfurnished_to_furnished';
      if (fromMode === 'furnished' && toMode === 'plans') return 'furnished_to_plans';
      if (fromMode === 'plans' && toMode === 'furnished') return 'plans_to_furnished';
      if (fromMode === 'plans' && toMode === 'unfurnished') return 'plans_to_unfurnished';
      if (fromMode === 'unfurnished' && toMode === 'plans') return 'unfurnished_to_plans';
      return '';
  };

  // --- TRANSITION HANDLERS ---
  const handleViewChange = (newMode: 'furnished' | 'unfurnished' | 'plans') => {
      if (!unitId || !unit || newMode === viewMode) return;
      if (newMode === 'furnished' && !unit.hasFurnishedView) newMode = 'plans';


      // Determine transition name from 6 possible combinations
      const transitionName = getTransitionName(viewMode, newMode);
      const videoUrl = transitionName ? getTransitionUrl(assetId, transitionName) : undefined;
      let targetStaticImage: string | undefined;
      
      // Determine target static image based on newMode
      if (newMode === 'furnished' || newMode === 'unfurnished' || newMode === 'plans') {
          targetStaticImage = getStaticViewUrl(assetId, newMode);
      }

      if (videoUrl) {
          // Play transition sequence
          const playSequence = async () => {
             setIsLoadingNav(true);
             try {
                const promises: Promise<void | HTMLImageElement>[] = [preloadVideo(videoUrl)];
                if (targetStaticImage) promises.push(preloadImages([targetStaticImage]));
                await Promise.all(promises);
             } catch(e) { console.warn("Transition preload failed", e); }
             setIsLoadingNav(false);
             
             setViewMode(newMode);
             setTransitionVideo(videoUrl);
             setIsPlayingTransition(true);
          };
          playSequence();

      } else {
          if (targetStaticImage) {
              setIsLoadingNav(true);
              preloadImages([targetStaticImage])
                .then(() => setViewMode(newMode))
                .finally(() => setIsLoadingNav(false));
          } else {
              setViewMode(newMode);
          }
      }
  };
  
  const startTransition = (targetMode: 'furnished' | 'unfurnished' | 'plans') => {
      handleViewChange(targetMode);
  };

  const handleFloorChange = (newFloor: 1 | 2) => {
      if (newFloor === duplexFloor) return;
      setDuplexFloor(newFloor);
      if (viewMode === 'furnished' || viewMode === 'unfurnished' || viewMode === 'plans') {
          const nextStaticImage = getStaticViewUrl(assetId, viewMode, newFloor);
          if (nextStaticImage) {
              preloadImages([nextStaticImage]).catch(() => {});
          }
      }
  };
  
  useEffect(() => {
     if (isPlayingTransition && videoRef.current) {
         videoRef.current.play().catch(e => console.warn("Transition play failed", e));
     }
  }, [isPlayingTransition]);


  if (!unit || !floor) {
    return (
      <div className="min-h-screen bg-white text-black flex items-center justify-center flex-col gap-4">
        <h1 className="text-2xl font-light">Unidad no encontrada</h1>
        <button 
          onClick={() => router.push('/plantas')} 
          className="px-6 py-2 bg-black text-white rounded-full hover:bg-neutral-800 transition-colors"
        >
          Volver a Plantas
        </button>
      </div>
    );
  }

  // Determine Main Content to display (Underneath video)
  const renderContent = () => {
      
      // Get the correct static image for the current mode
      const staticImageUrl = getStaticViewUrl(assetId, viewMode as any);
      
      return (
          <div className="w-full h-full bg-white relative">
             {staticImageUrl ? (
                 <img 
                    src={staticImageUrl} 
                    className="w-full h-full object-contain p-2 md:p-8"
                    alt={`${viewMode} View`}
                 />
             ) : (
                 <div className="w-full h-full flex items-center justify-center bg-neutral-200">
                     <p className="text-neutral-400">Image not found: {viewMode}</p>
                 </div>
             )}
             
             {/* State Label */}
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-black/50 backdrop-blur px-6 py-3 rounded-xl text-white font-light uppercase tracking-widest pointer-events-none opacity-0 hover:opacity-100 transition-opacity">
                  {viewMode === 'furnished' && (unit.subtitle === 'Terraza' ? 'Terraza' : `Amoblado${isDuplex ? ` - Piso ${duplexFloor}` : ''}`)}
                  {viewMode === 'unfurnished' && `Entregable${isDuplex ? ` - Piso ${duplexFloor}` : ''}`}
                  {viewMode === 'plans' && (unit.subtitle === 'Terraza' ? 'Medidas' : `Medidas${isDuplex ? ` - Piso ${duplexFloor}` : ''}`)}
              </div>
          </div>
      );
  };
  
  // Navigation State Logic (Full circular transition graph: Unfurnished <-> Furnished <-> Medidas)
  const getNavState = () => {
      if (!unit.hasFurnishedView) return { showLeft: false, showRight: false };
      if (viewMode === 'unfurnished') {
          return {
              showLeft: true,
              leftTarget: 'plans' as const,
              showRight: true,
              rightTarget: 'furnished' as const,
          };
      }
      if (viewMode === 'furnished') {
          return {
              showLeft: true,
              leftTarget: 'unfurnished' as const,
              showRight: true,
              rightTarget: 'plans' as const,
          };
      }
      if (viewMode === 'plans') {
          return {
              showLeft: true,
              leftTarget: 'furnished' as const,
              showRight: true,
              rightTarget: 'unfurnished' as const,
          };
      }
      return { showLeft: false, showRight: false }; // Tour
  };

  const getNavLabel = (target?: 'furnished' | 'unfurnished' | 'plans') => {
      if (!target) return '';
      if (target === 'unfurnished') return 'Entregable';
      if (target === 'furnished') return unit.subtitle === 'Terraza' ? 'Terraza' : 'Amoblado';
      if (target === 'plans') return 'Medidas';
      return '';
  };

  const navState = getNavState();

  if (isGalleryOpen) {
    return (
      <LivignoGallery
        title={`Unidad ${unit.id}`}
        context={['Galería', unit.subtitle, `Piso ${floor.name}`].filter(Boolean).join(' · ')}
        area={unit.dimensions}
        images={unitGalleryImages}
        onClose={() => setIsGalleryOpen(false)}
      />
    );
  }

  return (
    <div className="h-full bg-gray-50 font-sans flex flex-col md:flex-row overflow-hidden text-neutral-800">
      
      {/* GLOBAL SIDEBAR */}
      <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />

      {isBrochureOpen && brochureUrl && <BrochureModal url={brochureUrl} onClose={() => setIsBrochureOpen(false)} />}

      {/* MODAL */}
      <RequestInfoModal 
        isOpen={isRequestModalOpen} 
        onClose={() => setIsRequestModalOpen(false)} 
        unitId={unit.id} 
        floorId={floor.id} 
      />

      {/* GLOBAL SIDEBAR TOGGLE */}
      {/* GLOBAL CONTROLS (Left) */}
      <div className="fixed top-6 left-6 z-50 flex flex-col items-start gap-4 group pointer-events-auto">
        
        {/* Row 1: Menu + Back */}
        <div className="flex items-center gap-3">
            <button 
                onClick={() => setIsSidebarOpen(true)}
                className="p-3 text-white bg-brand-primary/80 hover:bg-brand-primary backdrop-blur-xl border border-white/20 rounded-full shadow-md transition-all hover:scale-105 cursor-pointer relative group/menu"
            >
                <Menu size={24} />
                <span className="absolute left-full ml-3 top-1/2 -translate-y-1/2 px-2 py-1 bg-black/80 backdrop-blur-md text-white text-xs rounded opacity-0 group-hover/menu:opacity-100 transition-opacity whitespace-nowrap pointer-events-none font-secondary tracking-wider uppercase">
                    Menú
                </span>
            </button>

            {!showDetails && (
                <button 
                    onClick={goBack}
                    className="p-3 bg-neutral-800 text-white rounded-full hover:bg-black transition-colors shadow-lg"
                >
                    <ArrowLeft size={20} />
                </button>
            )}
        </div>

        {/* Row 2: Ver Detalles (Tablet/Desktop Only - Hidden on Mobile) */}
        {!showDetails && (
            <button 
                onClick={() => setShowDetails(true)} 
                className="hidden lg:flex px-6 py-3 bg-brand-primary/90 hover:bg-brand-primary backdrop-blur-xl border border-white/20 text-white rounded-full transition-all shadow-xl items-center gap-2 font-bold text-sm tracking-wide uppercase hover:scale-105"
            >
                <span>Ver detalles</span>
            </button>
        )}
        
        {/* Badge - Visible when details hidden */}
        {!showDetails && (
             <div className="px-4 py-2 bg-neutral-600/90 backdrop-blur-sm text-white rounded-md shadow-lg text-xs font-medium tracking-wide">
                {fromCatalog ? 'Recorridos' : 'Planta '+floor.name}
             </div>
        )}
      </div>

      <div 
        inert={!showDetails} className={`unit-info bg-white border-r border-gray-200 flex flex-col shrink-0 z-[60] shadow-xl transition-all duration-300 ease-in-out
            ${showDetails 
                ? 'fixed inset-0 w-full h-full xl:relative xl:w-[420px] xl:h-full xl:inset-auto translate-x-0 opacity-100' 
                : 'fixed inset-y-0 left-0 w-0 xl:relative xl:w-0 -translate-x-full opacity-0 overflow-hidden'}
        `}
      >
        
        {/* Header / Nav */}
        <div className="px-6 pt-6 pb-2 w-full xl:min-w-[420px]">
            <div className="flex flex-col items-start gap-4 mb-2">
                 <button 
                    onClick={() => setIsSidebarOpen(true)}
                    aria-label="Abrir menú" className="p-3 rounded-full bg-[#ce994d] hover:bg-[#a87931] text-white shadow-lg transition-all hover:scale-105"
                    title="Menu"
                 >
                    <Menu size={26} />
                 </button>
                 <img className="unit-logo hidden" src="/identity/livigno-logo.png" alt="Livigno 555" />
                 <button 
                    onClick={goBack}
                    className="p-2 -ml-2 rounded-full hover:bg-gray-100 transition-colors text-neutral-900"
                    title={fromCatalog ? 'Volver a Recorridos' : 'Volver a Plantas'}
                >
                    <ArrowLeft size={24} />
                </button>
            </div>
            <div className="flex justify-between items-start pt-2">
                
                {/* Left: Title & Subtitle */}
                <div>
                     <h1 className="text-3xl font-semibold tracking-tight text-neutral-900 mb-0">{unit.id}</h1>
                     <p className="text-base text-slate-500 font-medium">{unit.subtitle || 'Unit'}</p>
                </div>

                {/* Right: Status, Share, Close */}
                <div className="flex items-center gap-2">
                    {/* Status Badge */}
                    {unit.subtitle === 'Terraza' ? (
                         <span className="px-2 py-1 rounded-md text-[10px] font-bold uppercase tracking-widest border bg-gray-100 text-gray-500 border-gray-200">
                            Common
                        </span>
                    ) : (
                        <span className={`
                            px-2 py-1 rounded-md text-[10px] font-bold uppercase tracking-widest flex items-center gap-1.5 border
                            ${unit.status === 'available' ? 'bg-green-50 text-green-600 border-green-100' : ''}
                            ${unit.status === 'reserved' ? 'bg-amber-50 text-amber-600 border-amber-100' : ''}
                            ${unit.status === 'sold' ? 'bg-red-50 text-red-600 border-red-100' : ''}
                        `}>
                            {UnitStatusString[unit.status]}
                        </span>
                    )}

                    <button type="button" aria-label="Compartir ficha" title="Compartir ficha" onClick={share} className="p-2 rounded-full hover:bg-gray-100 transition-colors text-gray-500">
                        <Share2 size={20} />
                    </button>
                    <button 
                        className="p-2 rounded-full hover:bg-gray-100 transition-colors text-gray-500"
                        aria-label="Ver plano" title="Ver plano" onClick={() => setShowDetails(false)}
                    >
                        <X size={20} cursor="pointer"/>
                    </button>
                </div>
            </div>
        </div>

        {notice && <p role="status" className="px-6 py-1 text-xs text-brand-primary">{notice}</p>}
        {/* Scrollable Content */}
        <div className="min-h-0 flex-1 overflow-y-auto w-full xl:min-w-[420px]">
             
             {/* [MOBILE View (< XL)] - Compact Centered Icons */}
             {unit.subtitle !== 'Terraza' && (
             <div className="xl:hidden px-6 py-4 flex flex-col justify-center min-h-full gap-4">
                 {has360 && <img className="unit-photo" src={'/lv360/r3/showrooms/livigno/fichas/' + unit.id + '.jpg'} alt={'Vista interior del departamento ' + unit.id} />}
                    <div className="bg-gray-50 rounded-2xl p-4 flex justify-center">
                    <ul className="flex w-full items-center justify-around gap-2">
                        <li className="flex flex-col items-center gap-2 text-neutral-700">
                            <Ruler strokeWidth={1.5} className="text-brand-gold" size={24} />
                            <span className="text-xs font-bold uppercase tracking-wider">{unit.dimensions > 0 ? `${unit.dimensions.toFixed(2)} m²` : 'Área por confirmar'}</span>
                            {unit.areaBreakdown && <span className="text-[10px] text-neutral-500">({unit.areaBreakdown} m²)</span>}
                        </li>
                        <li className="flex flex-col items-center gap-2 text-neutral-700">
                            <Bed strokeWidth={1.5} className="text-brand-gold" size={24} />
                            <span className="text-xs font-bold uppercase tracking-wider">{unit.bedrooms} dorm.</span>
                        </li>
                        <li className="flex flex-col items-center gap-2 text-neutral-700">
                             <Bath strokeWidth={1.5} className="text-brand-gold" size={24} />
                             <span className="text-xs font-bold uppercase tracking-wider">{unit.bathrooms} {unit.bathrooms === 1 ? 'baño' : 'baños'}</span>
                        </li>
                    </ul>
                 </div>
             </div>
             )}

             {/* [DESKTOP View (>= XL)] - Detailed List & Poster */}
             <div className="hidden xl:block px-6 py-8 space-y-8">
                 {/* Availability Poster - Hidden for Terraza */}
                 {unit.subtitle !== 'Terraza' && (
                 <>
                 <div 
                    className="text-center py-12 rounded-xl relative overflow-hidden group shadow-inner"
                    style={{
                        backgroundImage: unitGalleryImages[0] ? `url("${unitGalleryImages[0].src}")` : 'none',
                        backgroundColor: '#a3a3a3',
                        backgroundSize: 'cover',
                        backgroundPosition: 'center'
                    }}
                 >
                     {/* Dark Overlay for readability */}
                     <div className="absolute inset-0 bg-black/30 group-hover:bg-black/20 transition-colors" />
                     
                     <p className="text-white italic font-serif text-lg relative z-10 drop-shadow-md">
                        {unit.status === 'available' ? 'Esta unidad está disponible' : 'Esta unidad no está disponible'}
                     </p>
                </div>

                <div className="border-t border-gray-100 my-6" />
                </>
                )}

                {/* Installations List */}
                {unit.subtitle !== 'Terraza' && (
                <div>
                    <h3 className="text-xs font-bold uppercase tracking-widest text-neutral-900 mb-6">Instalaciones</h3>
                    <ul className="space-y-6">
                        <li className="flex items-center gap-4 text-neutral-700">
                            <Ruler strokeWidth={1.5} className="text-brand-gold" size={22} />
                            <span className="text-sm font-medium">{unit.dimensions > 0 ? `Área ocupada ${unit.dimensions.toFixed(2)} m²` : 'Área por confirmar'}{unit.areaBreakdown && ` (${unit.areaBreakdown} m²)`}</span>
                        </li>
                        <li className="flex items-center gap-4 text-neutral-700">
                            <Bed strokeWidth={1.5} className="text-brand-gold" size={22} />
                            <span className="text-sm font-medium">{unit.bedrooms} {unit.bedrooms === 1 ? 'dormitorio' : 'dormitorios'}</span>
                        </li>
                        <li className="flex items-center gap-4 text-neutral-700">
                             <Bath strokeWidth={1.5} className="text-brand-gold" size={22} />
                             <span className="text-sm font-medium">{unit.bathrooms} {unit.bathrooms === 1 ? 'baño' : 'baños'}</span>
                        </li>
                    </ul>
                </div>
                )}

             </div>
        </div>

        {/* Footer Actions */}
        <div className="unit-actions p-6 border-t border-gray-100 bg-white w-full xl:min-w-[420px] flex flex-col gap-4">
             {has360 && <div className="unit-links xl:hidden">
                <button onClick={() => setShowDetails(false)}>Ver plano</button>
                <button onClick={open360}><Rotate3d size={18} />Recorrer 360°</button>
             </div>}

                 {/* Brochure Button */}
                 {brochureUrl && <button
                    onClick={() => setIsBrochureOpen(true)}
                    className="w-full py-3 bg-brand-primary text-white rounded-xl font-bold text-sm transition-colors shadow-sm border border-gray-100"
                 >
                     Ver Brochure
                 </button>}

             {/* Request Info Button (Row Style) */}
             {unit.subtitle !== 'Terraza' && (
             <button 
                onClick={() => setIsRequestModalOpen(true)}
                className="w-full flex items-center justify-between py-2 group"
             >
                 <span className="font-bold text-sm text-neutral-900 group-hover:text-brand-primary transition-colors">Solicitar información</span>
                 <Mail size={22} className="text-gray-300 group-hover:text-brand-primary transition-colors" />
             </button>
             )}
        </div>
      </div>

      {/* RIGHT PANEL - FLOORPLAN / MAP / GALLERY */}
      <div className={`flex-1 relative bg-gray-900 overflow-hidden flex-col ${showDetails ? 'hidden xl:flex' : 'flex'}`}>
            

            <div 
                 className={`absolute top-6 right-6 z-20 flex flex-col items-end gap-3 pointer-events-auto transition-opacity duration-300 `}
            >
                 {/* Desktop: Horizontal Row including Expand */}
                 <div className="hidden lg:flex flex-row items-center gap-3">
                     
                     {/* Gallery */}
                     {unit.hasGallery && <button 
                        onClick={() => setIsGalleryOpen(true)}
                        className="px-5 py-3 rounded-full transition-all shadow-lg backdrop-blur-md border border-white/20 flex items-center gap-2 bg-brand-primary/80 text-white hover:bg-brand-primary"
                        title="Galería"
                        aria-label="Abrir galería"
                     >
                         <ImageIcon size={20} />
                         <span className="hidden xl:inline font-medium text-sm tracking-wide">Galería</span>
                     </button>}

                     {/* Recorrido */}
                      {has360 && (
                          <button 
                            onClick={() => open360()}
                            className={`px-5 py-3 rounded-full transition-all shadow-lg backdrop-blur-md border border-white/20 flex items-center gap-2
                                bg-brand-primary/80 text-white hover:bg-brand-primary`}
                             title="Recorrido"
                         >
                             <Rotate3d size={20} />
                             <span className="hidden xl:inline font-medium text-sm tracking-wide">Recorrido</span>
                         </button>
                      )}

                     {/* Fullscreen Toggle */}
                     <FullScreenToggle />
                 </div>

                 {/* Mobile: Vertical Stack (Expand + More) */}
                 <div className="lg:hidden flex flex-col items-end gap-3">
                     <FullScreenToggle />
                     <button 
                        aria-label="Opciones del departamento" onClick={() => setIsMobileMenuOpen(true)}
                        className="p-3 rounded-full bg-brand-primary/80 text-white hover:bg-brand-primary backdrop-blur-md border border-white/20 shadow-lg transition-colors"
                     >
                         <MoreVertical size={20} />
                     </button>
                 </div>
            </div>

            {/* Mobile Action Menu Overlay */}
            {isMobileMenuOpen && (
                <div 
                    className="fixed inset-0 z-[60] overflow-y-auto bg-black/90 backdrop-blur-sm flex flex-col items-end justify-center-safe px-8 py-20 md:pr-16 gap-4 animate-fade-in"
                    onClick={() => setIsMobileMenuOpen(false)}
                >
                    {/* Ver Detalles Option */}
                    <button 
                        onClick={() => {
                            setShowDetails(true);
                            setIsMobileMenuOpen(false);
                        }}
                        className="flex items-center gap-4 text-white hover:text-brand-primary transition-colors group text-right"
                    >
                        <span className="text-xl font-light uppercase tracking-widest">Ver Detalles</span>
                        <div className="p-4 rounded-full bg-neutral-800 group-hover:bg-brand-primary transition-colors border border-white/10">
                            <PanelRightOpen size={24} />
                        </div>
                    </button>

                     {/* Tour Button */}
                      {has360 && (
                          <button 
                            onClick={() => {
                                setIsMobileMenuOpen(false);
                                open360();
                            }}
                            className="flex items-center gap-4 text-white hover:text-brand-primary transition-colors group text-right"
                         >
                             <span className="text-xl font-light uppercase tracking-widest">Tour 360</span>
                             <div className={`p-4 rounded-full transition-colors border border-white/10 group-hover:bg-brand-primary
                                bg-neutral-800
                            `}>
                                <Rotate3d size={24} />
                            </div>
                         </button>
                      )}
                 
                     {/* Gallery Button */}
                     {unit.hasGallery && <button 
                        onClick={() => {
                            setIsMobileMenuOpen(false);
                            setIsGalleryOpen(true);
                        }}
                        className="flex items-center gap-4 text-white hover:text-brand-primary transition-colors group text-right"
                     >
                         <span className="text-xl font-light uppercase tracking-widest">Galería</span>
                         <div className="p-4 rounded-full transition-colors border border-white/10 bg-neutral-800 group-hover:bg-brand-primary">
                             <ImageIcon size={24} />
                         </div>
                     </button>}
                    
                     {/* Close Menu Button (Optional, clicking bg works too) */}
                     <div className="absolute top-6 right-6">
                        <button 
                            onClick={() => setIsMobileMenuOpen(false)}
                            className="p-3 rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors"
                        >
                            <X size={24} />
                        </button>
                     </div>
                </div>
            )}

            {/* Content Area */}
            <div className="absolute inset-0 z-0">
                {/* Main Content (Static/Gallery/Tour) */}
                {renderContent()}
                
                {/* Transition Video Overlay */}
                {isPlayingTransition && transitionVideo && (
                    <div className="absolute inset-0 z-40 bg-black">
                        <video 
                            ref={videoRef}
                            src={transitionVideo}
                            className="w-full h-full object-contain"
                            playsInline
                            // muted 
                            // autoPlay called in useEffect
                            onEnded={() => {
                                setIsPlayingTransition(false);
                                setTransitionVideo(null);
                            }}
                        />
                    </div>
                )}
                
                {/* Loading Overlay */}
                {isLoadingNav && (
                    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/20 backdrop-blur-sm">
                        <div className="w-10 h-10 border-4 border-white border-t-transparent rounded-full animate-spin"></div>
                    </div>
                )}

                {/* Navigation Arrows (Only if NOT in gallery or tour) */}
                {!isPlayingTransition && !isLoadingNav && (
                    <>
                        {navState.showLeft && navState.leftTarget && (
                           <button 
                                onClick={() => startTransition(navState.leftTarget!)}
                                aria-label={getNavLabel(navState.leftTarget)} className="unit-step absolute left-6 top-1/2 -translate-y-1/2 z-30 flex items-center gap-3 p-3 bg-black/40 hover:bg-black/60 backdrop-blur text-white rounded-full transition-all group pr-5 cursor-pointer"
                           >
                               <ChevronLeft size={28} className="group-hover:-translate-x-1 transition-transform" />
                                <span className="text-sm font-medium tracking-wide uppercase hidden sm:block">
                                   {getNavLabel(navState.leftTarget)}
                               </span>
                           </button>
                        )}
                        
                        {navState.showRight && navState.rightTarget && (
                           <button 
                                onClick={() => startTransition(navState.rightTarget!)}
                                aria-label={getNavLabel(navState.rightTarget)} className="unit-step absolute right-6 top-1/2 -translate-y-1/2 z-30 flex items-center gap-3 p-3 bg-black/40 hover:bg-black/60 backdrop-blur text-white rounded-full transition-all group pl-5 cursor-pointer"
                           >
                               <span className="text-sm font-medium tracking-wide uppercase hidden sm:block">
                                    {getNavLabel(navState.rightTarget)}
                               </span>
                               <ChevronRight size={28} className="group-hover:translate-x-1 transition-transform" />
                           </button>
                        )}

                        {/* Direct View Mode Switcher + Duplex Floor Selector (Bottom Floating Bar) */}
                        <div className="unit-view-tabs absolute bottom-6 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-2 pointer-events-auto">
                            {/* Duplex Floor Selector */}
                            {isDuplex && (
                                <div className="flex items-center gap-1 p-1 bg-black/70 backdrop-blur-md rounded-full border border-white/20 shadow-xl">
                                    <button
                                        onClick={() => handleFloorChange(1)}
                                        className={`px-4 py-1.5 rounded-full text-xs font-semibold tracking-wider uppercase transition-all cursor-pointer ${
                                            duplexFloor === 1
                                                ? 'bg-brand-primary text-white shadow-md'
                                                : 'text-neutral-300 hover:text-white'
                                        }`}
                                    >
                                        Nivel 1
                                    </button>
                                    <button
                                        onClick={() => handleFloorChange(2)}
                                        className={`px-4 py-1.5 rounded-full text-xs font-semibold tracking-wider uppercase transition-all cursor-pointer ${
                                            duplexFloor === 2
                                                ? 'bg-brand-primary text-white shadow-md'
                                                : 'text-neutral-300 hover:text-white'
                                        }`}
                                    >
                                        Nivel 2
                                    </button>
                                </div>
                            )}

                            {/* View Mode Pills */}
                            {unit.hasFurnishedView && (
                                <div className="flex items-center gap-1 p-1 bg-black/70 backdrop-blur-md rounded-full border border-white/20 shadow-xl">
                                    <button
                                        onClick={() => handleViewChange('unfurnished')}
                                        className={`px-4 py-1.5 rounded-full text-xs font-semibold tracking-wider uppercase transition-all cursor-pointer ${
                                            viewMode === 'unfurnished'
                                                ? 'bg-brand-primary text-white shadow-md'
                                                : 'text-neutral-300 hover:text-white'
                                        }`}
                                    >
                                        Entregable
                                    </button>
                                    <button
                                        onClick={() => handleViewChange('furnished')}
                                        className={`px-4 py-1.5 rounded-full text-xs font-semibold tracking-wider uppercase transition-all cursor-pointer ${
                                            viewMode === 'furnished'
                                                ? 'bg-brand-primary text-white shadow-md'
                                                : 'text-neutral-300 hover:text-white'
                                        }`}
                                    >
                                        {unit.subtitle === 'Terraza' ? 'Terraza' : 'Amoblado'}
                                    </button>
                                    <button
                                        onClick={() => handleViewChange('plans')}
                                        className={`px-4 py-1.5 rounded-full text-xs font-semibold tracking-wider uppercase transition-all cursor-pointer ${
                                            viewMode === 'plans'
                                                ? 'bg-brand-primary text-white shadow-md'
                                                : 'text-neutral-300 hover:text-white'
                                        }`}
                                    >
                                        Medidas
                                    </button>
                                </div>
                            )}
                        </div>
                    </>
                )}
            </div>
      </div>
    </div>
  );
};

export default UnitPage;
