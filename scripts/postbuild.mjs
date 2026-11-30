import { readdir, readFile, writeFile, mkdir, access } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve('dist');
const slug = JSON.parse(await readFile('package.json', 'utf8')).name;
const exists = async (file) => access(file).then(() => true).catch(() => false);

async function walk(dir) {
  const result = [];
  for (const item of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, item.name);
    if (item.isDirectory()) result.push(...await walk(full));
    else result.push(full);
  }
  return result;
}

const files = await walk(root);
const htmlFiles = files.filter((file) => file.toLowerCase().endsWith('.html'));
if (!htmlFiles.some((file) => path.relative(root, file) === 'index.html')) {
  throw new Error('Build verification failed: dist/index.html is missing');
}
if (htmlFiles.length === 0) throw new Error('Build verification failed: no HTML pages were generated');

const manifestPath = path.join(root, 'manifest.webmanifest');
const swPath = path.join(root, 'sw.js');
const iconPath = path.join(root, 'pwa-icon.svg');
const registerPath = path.join(root, 'js', 'pwa-register.js');

const iconSvg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="96" fill="#2563eb"/><path d="M256 64c-88 0-160 70-160 158 0 113 160 244 160 244s160-131 160-244C416 134 344 64 256 64z" fill="#fff"/><circle cx="256" cy="222" r="58" fill="#2563eb"/></svg>\n';
if (!await exists(iconPath)) await writeFile(iconPath, iconSvg);

if (!await exists(manifestPath)) {
  const icons = [];
  for (const [src, size] of [['/icons/icon-192.png','192x192'], ['/icons/icon-512.png','512x512']]) {
    if (await exists(path.join(root, src.slice(1)))) icons.push({ src, sizes:size, type:'image/png', purpose:'any maskable' });
  }
  if (icons.length === 0) icons.push({src:'/pwa-icon.svg',sizes:'any',type:'image/svg+xml',purpose:'any maskable'});
  await writeFile(manifestPath, JSON.stringify({
    name:slug.replace(/-/g,' ').replace(/\b\w/g,c=>c.toUpperCase()),
    short_name:slug.slice(0,16),
    start_url:'/',
    scope:'/',
    display:'standalone',
    background_color:'#ffffff',
    theme_color:'#2563eb',
    icons
  }, null, 2)+'\n');
}

if (!await exists(swPath)) {
  const worker = "const CACHE = '"+slug+"-shell-v1';\n"+
    "self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(['/','/manifest.webmanifest']).catch(()=>{})).then(()=>self.skipWaiting())));\n"+
    "self.addEventListener('activate', e => e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));\n"+
    "self.addEventListener('fetch', e => { const u=new URL(e.request.url); if(e.request.method!=='GET'||u.origin!==location.origin||u.pathname.startsWith('/api/')) return; if(e.request.mode==='navigate'){e.respondWith(fetch(e.request).catch(()=>caches.match('/')));return;} e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request).then(res=>{if(res.ok){const c=res.clone();caches.open(CACHE).then(cache=>cache.put(e.request,c)).catch(()=>{});}return res;}))); });\n";
  await writeFile(swPath, worker);
}

await mkdir(path.dirname(registerPath), { recursive:true });
if (!await exists(registerPath)) {
  await writeFile(registerPath, "if ('serviceWorker' in navigator) { window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js', {scope:'/'}).catch(() => {})); }\n");
}

let changedPages = 0;
for (const file of htmlFiles) {
  let html = await readFile(file, 'utf8');
  const before = html;
  if (!/<link\b[^>]*rel=['"]manifest['"]/i.test(html)) {
    html = /<\/head>/i.test(html) ? html.replace(/<\/head>/i, '  <link rel="manifest" href="/manifest.webmanifest">\n</head>') : '<link rel="manifest" href="/manifest.webmanifest">\n'+html;
  }
  if (!/(?:serviceWorker\.register|\/js\/pwa(?:-register)?\.js)/i.test(html)) {
    const tag = '<script src="/js/pwa-register.js" defer></script>\n';
    const analytics = html.search(/<script\b[^>]*src=['"][^'"]*analytics[^'"]*['"]/i);
    if (analytics >= 0) html = html.slice(0, analytics)+tag+html.slice(analytics);
    else if (/<\/body>/i.test(html)) html = html.replace(/<\/body>/i, tag+'</body>');
    else html += '\n'+tag;
  }
  if (html !== before) {
    await writeFile(file, html);
    changedPages++;
  }
}

const afterFiles = await walk(root);
const afterHtml = afterFiles.filter((file) => file.toLowerCase().endsWith('.html'));
if (!(await exists(manifestPath)) || !(await exists(swPath))) throw new Error('PWA verification failed: manifest or service worker missing');
for (const file of afterHtml) {
  const html = await readFile(file, 'utf8');
  if (!/<link\b[^>]*rel=['"]manifest['"]/i.test(html)) throw new Error('PWA manifest link missing: '+path.relative(root,file));
  if (!/(?:serviceWorker\.register|\/js\/pwa(?:-register)?\.js)/i.test(html)) throw new Error('PWA registration missing: '+path.relative(root,file));
}
console.log(JSON.stringify({site:slug,pages:afterHtml.length,pwa:'verified',pagesUpdatedForPwa:changedPages}));
