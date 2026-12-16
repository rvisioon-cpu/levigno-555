"use client";

import { useEffect, useRef, useState } from 'react';
import Sidebar from '@/components/layout/Sidebar';

import { apartmentUnits } from '@/data/floors';

// Mismo inventario que las fichas y plantas, sin duplicar el segundo nivel del dúplex.
const units = JSON.stringify(apartmentUnits
  .map(({ id, floorId, dimensions, bedrooms, bathrooms, subtitle }) =>
    ({ id, floorId, dimensions, bedrooms, bathrooms, subtitle }))
  .sort((a, b) => Number(a.id) - Number(b.id)));

export default function RecorridosPage() {
  const frame = useRef<HTMLIFrameElement>(null);
  const [menu, setMenu] = useState(false);
  useEffect(() => {
    function openMenu(ev: MessageEvent) {
      if (ev.origin === location.origin && ev.source === frame.current?.contentWindow &&
          ev.data === 'livigno:menu') setMenu(true);
    }
    window.addEventListener('message', openMenu);
    return () => window.removeEventListener('message', openMenu);
  }, []);
  return (
    <main className="fixed inset-0 bg-[#0b262c]">
      <iframe ref={frame} data-units={units} title="Recorridos de Livigno 555" src="/lv360/r3/visor.html"
        className="block h-full w-full border-0" allowFullScreen
        allow="xr-spatial-tracking; gyroscope; accelerometer; fullscreen; autoplay" />
      <Sidebar isOpen={menu} onClose={() => setMenu(false)} />
    </main>
  );
}
