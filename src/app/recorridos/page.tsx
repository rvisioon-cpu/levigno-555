"use client";

import { useEffect, useRef, useState } from 'react';
import Sidebar from '@/components/layout/Sidebar';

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
      <iframe ref={frame} title="Recorridos de Livigno 555" src="/lv360/r3/visor.html"
        className="block h-full w-full border-0" allowFullScreen
        allow="xr-spatial-tracking; gyroscope; accelerometer; fullscreen; autoplay" />
      <Sidebar isOpen={menu} onClose={() => setMenu(false)} />
    </main>
  );
}

