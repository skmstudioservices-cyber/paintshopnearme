import { readFile, writeFile, mkdir, readdir, access } from 'node:fs/promises';
import path from 'node:path';
const root = path.resolve('dist');
const data = JSON.parse(await readFile('seo-content.json', 'utf8'));
const origin = new URL(data.origin).origin;
const published = data.datePublished || '2026-12-01';
const exists = (file) => access(file).then(() => true).catch(() => false);
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const xml = esc;
async function walk(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes:true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...await walk(file));
    else out.push(file);
  }
  return out;
}
const pagePath = '/guides/' + data.slug + '/';
const articleUrl = origin + pagePath;
const sections = data.sections.map((section) => {
  const points = (section.points || []).map((item) => '<li>' + esc(item) + '</li>').join('');
  return '<section class="mt-10"><h2 class="mb-3 text-2xl font-semibold tracking-tight text-slate-900">' + esc(section.heading) + '</h2><p class="leading-7 text-slate-700">' + esc(section.body) + '</p>' + (points ? '<ul class="mt-4 list-disc space-y-2 pl-6 text-slate-700">' + points + '</ul>' : '') + '</section>';
}).join('');
const faqs = data.faqs.map((faq) => '<details class="rounded-xl border border-slate-200 p-4"><summary class="cursor-pointer font-semibold text-slate-900">' + esc(faq.q) + '</summary><p class="mt-3 leading-7 text-slate-700">' + esc(faq.a) + '</p></details>').join('');
const sources = data.sources.map((s) => '<li><a class="underline decoration-slate-400 underline-offset-4" href="' + esc(s.url) + '" target="_blank" rel="noopener noreferrer">' + esc(s.label) + '</a>' + (s.note ? ' — ' + esc(s.note) : '') + '</li>').join('');
const org = {'@type':'Organization',name:'SKM Studio Network',url:origin + '/'};
const articleSchema = {'@context':'https://schema.org','@type':'Article',headline:data.title,description:data.description,datePublished:published,dateModified:published,inLanguage:'en-IN',mainEntityOfPage:articleUrl,author:org,publisher:org};
const faqSchema = {'@context':'https://schema.org','@type':'FAQPage',mainEntity:data.faqs.map((f)=>({'@type':'Question',name:f.q,acceptedAnswer:{'@type':'Answer',text:f.a}}))};
const breadcrumbSchema = {'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:[{'@type':'ListItem',position:1,name:'Home',item:origin+'/'},{'@type':'ListItem',position:2,name:'Guides',item:origin+'/guides/'},{'@type':'ListItem',position:3,name:data.title,item:articleUrl}]};
const jsonScript = (obj) => '<script type="application/ld+json">' + JSON.stringify(obj).replace(/</g,'\\u003c') + '</script>';
const articleHtml = '<!doctype html><html lang="en-IN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
'<title>' + esc(data.title) + ' | ' + esc(data.siteName) + '</title><meta name="description" content="' + esc(data.description) + '">' +
'<meta name="robots" content="index,follow"><link rel="canonical" href="' + esc(articleUrl) + '">' +
'<link rel="manifest" href="/manifest.webmanifest"><link rel="stylesheet" href="/assets/tailwind.css"><meta name="theme-color" content="#2563eb">' +
'<meta property="og:type" content="article"><meta property="og:title" content="' + esc(data.title) + '"><meta property="og:description" content="' + esc(data.description) + '">' +
'<meta property="og:url" content="' + esc(articleUrl) + '"><meta name="twitter:card" content="summary">' +
jsonScript(articleSchema) + jsonScript(faqSchema) + jsonScript(breadcrumbSchema) + '</head><body class="min-h-screen bg-slate-50 text-slate-800 antialiased">' +
'<header class="border-b border-slate-200 bg-white"><div class="mx-auto max-w-4xl px-4 py-4"><a class="font-semibold text-blue-700 underline" href="/">← ' + esc(data.siteName) + '</a><span class="ml-3 text-sm text-slate-500">Practical guide</span></div></header>' +
'<main class="mx-auto max-w-4xl px-4 py-8 md:py-12"><nav class="mb-6 text-sm text-slate-500" aria-label="Breadcrumb"><a class="underline" href="/">Home</a> / <a class="underline" href="/guides/">Guides</a> / <span>' + esc(data.title) + '</span></nav>' +
'<article><header class="mb-8"><p class="mb-2 text-sm font-semibold uppercase tracking-wide text-blue-700">' + esc(data.kicker || 'India location guide') + '</p><h1 class="text-3xl font-bold tracking-tight text-slate-950 md:text-4xl">' + esc(data.title) + '</h1>' +
'<p class="mt-4 text-lg leading-8 text-slate-700">' + esc(data.intro) + '</p><p class="mt-3 text-xs text-slate-500">Editorial guide · Reviewed ' + esc(published) + ' · Listings can change; confirm directly before travelling.</p></header>' +
sections +
'<section class="mt-10 rounded-2xl border border-blue-100 bg-blue-50 p-5 md:p-6"><h2 class="text-xl font-semibold text-slate-950">Use the live ' + esc(data.categoryLabel) + ' map</h2>' +
'<p class="mt-2 leading-7 text-slate-700">Return to the map to search around your location or choose a city. Check the displayed name, address, opening information and service details before setting out. A map result is a discovery aid, not a guarantee that a place is open, licensed, available or officially endorsed.</p>' +
'<a class="mt-4 inline-flex rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white no-underline hover:bg-blue-800" href="/">Open ' + esc(data.siteName) + ' map</a></section>' +
'<section class="mt-10"><h2 class="mb-4 text-2xl font-semibold text-slate-900">Common questions</h2><div class="space-y-3">' + faqs + '</div></section>' +
'<section class="mt-10"><h2 class="mb-3 text-xl font-semibold text-slate-900">Sources and further checks</h2><ul class="list-disc space-y-2 pl-6 text-sm leading-6 text-slate-700">' +
'<li><a class="underline" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap attribution and data licence</a> — map data can be incomplete or out of date.</li>' + sources + '</ul>' +
'<p class="mt-5 text-sm leading-6 text-slate-600">This guide is general information, not a substitute for confirmation from the relevant business, public authority or qualified professional. We do not invent ratings, opening hours, prices, availability or official affiliations. Where a detail is not shown, contact the provider or check its official channel.</p></section>' +
'</article></main><footer class="mt-12 border-t border-slate-200 bg-white"><div class="mx-auto max-w-4xl px-4 py-6 text-sm text-slate-500">© ' + esc(data.siteName) + ' · Map data attribution: OpenStreetMap contributors</div></footer><script src="/js/pwa-register.js" defer></script></body></html>';
const guideDir = path.join(root,'guides',data.slug);
await mkdir(guideDir,{recursive:true});
await writeFile(path.join(guideDir,'index.html'),articleHtml);

const allHtml = (await walk(root)).filter((file) => file.toLowerCase().endsWith('.html'));
const sitemapUrls = [];
for (const file of allHtml) {
  const relative = path.relative(root,file).split(path.sep).join('/');
  if (relative === '404.html' || relative.startsWith('sitemap/')) continue;
  let html = await readFile(file,'utf8');
  if (/name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(html)) continue;
  const urlPath = relative === 'index.html' ? '/' : relative.endsWith('/index.html') ? '/' + relative.slice(0,-10) : '/' + relative;
  const canonical = origin + urlPath;
  const canonicalTag = '<link rel="canonical" href="' + canonical + '">';
  if (/<link\b[^>]*rel=["']canonical["']/i.test(html)) html = html.replace(/<link\b[^>]*rel=["']canonical["'][^>]*>/i,canonicalTag);
  else html = html.replace(/<\/head>/i,'  ' + canonicalTag + '\n</head>');
  if (!/<link\b[^>]*href=["']\/assets\/tailwind\.css["']/i.test(html)) html = html.replace(/<\/head>/i,'  <link rel="stylesheet" href="/assets/tailwind.css">\n</head>');
  if (relative === 'index.html' && !html.includes('data-seo-guide-link')) {
    const link = '<section data-seo-guide-link class="mx-auto my-8 max-w-5xl rounded-2xl border border-slate-200 bg-white p-5 md:p-7"><p class="text-xs font-semibold uppercase tracking-wide text-blue-700">Practical guide</p><h2 class="mt-2 text-xl font-semibold text-slate-900">' + esc(data.guideCardTitle) + '</h2><p class="mt-2 leading-7 text-slate-700">' + esc(data.guideCardDescription) + '</p><a class="mt-3 inline-flex font-semibold text-blue-700 underline" href="' + pagePath + '">Read the complete guide →</a></section>';
    html = html.replace(/<\/body>/i,link + '\n<script src="/js/pwa-register.js" defer></script>\n</body>');
  }
  await writeFile(file,html);
  sitemapUrls.push(origin + urlPath);
}
sitemapUrls.push(articleUrl);
const unique = [...new Set(sitemapUrls)].sort();
const sitemap = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + unique.map((url)=>'  <url><loc>' + xml(url) + '</loc></url>').join('\n') + '\n</urlset>\n';
await writeFile(path.join(root,'sitemap.xml'),sitemap);
const robotsPath = path.join(root,'robots.txt');
let robots = await exists(robotsPath) ? await readFile(robotsPath,'utf8') : 'User-agent: *\nAllow: /\n';
robots = robots.replace(/^Sitemap:\s*.*$/gmi,'').trimEnd() + '\nSitemap: ' + origin + '/sitemap.xml\n';
await writeFile(robotsPath,robots);
console.log(JSON.stringify({site:data.siteName,guide:articleUrl,htmlPages:allHtml.length,sitemapUrls:unique.length,structuredData:['Article','FAQPage','BreadcrumbList'],canonicalOrigin:origin}));
