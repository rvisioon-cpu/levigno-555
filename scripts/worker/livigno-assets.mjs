// Only serve indexed JPEG faces. A visit reads individual byte ranges, never a whole pack.
import { faces } from './livigno-faces.mjs';

const root = '/lv360/r3/showrooms/livigno/';
export async function tourAsset(request, env, ctx) {
  const url = new URL(request.url);
  if (!url.pathname.startsWith(root)) return null;
  const path = url.pathname.slice(root.length);
  if (!path.startsWith('cubos/') && !path.startsWith('movil/')) return null;
  const record = faces[path];
  if (!record) return new Response(null, {status:404});
  if (!['HEAD','GET'].includes(request.method)) return new Response(null, {status:405});
  const [pack, offset, length] = record;
  const headers = {
    'content-type':'image/jpeg', 'content-length':String(length),
    'cache-control':'public, max-age=31536000, immutable',
    'x-content-type-options':'nosniff',
    etag:'"lv3-'+pack+'-'+offset+'-'+length+'"'
  };
  if (request.headers.get('If-None-Match') === headers.etag)
    return new Response(null, {status:304, headers:{etag:headers.etag}});
  const cache = caches.default;
  const key = new Request(url.origin + url.pathname);
  const hit = await cache.match(key);
  if (hit) return request.method==='HEAD' ? new Response(null,{headers:hit.headers}) : hit;
  const object = await env.ASSETS_BUCKET.get('tours/livigno-20261216-r3/'+pack+'.bin',{range:{offset,length}});
  if (!object) return new Response('Panorama no disponible',{status:503});
  if (request.method==='HEAD') {
    await object.body.cancel();
    return new Response(null,{headers});
  }
  const result = new Response(object.body,{headers});
  ctx.waitUntil(cache.put(key,result.clone()).catch(()=>{}));
  return result;
}

