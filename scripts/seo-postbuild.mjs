import { readFile, writeFile, mkdir, readdir, access } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve('dist');
const data = JSON.parse(await readFile('seo-content.json', 'utf8'));
const origin = new URL(data.origin).origin;
const published = data.datePublished || '2026-12-01';
const exists = (file) => access(file).then(() => true).catch(() => false);
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const xml = esc;
const slugify = (value) => String(value || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'section';
async function walk(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes:true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...await walk(file));
    else out.push(file);
  }
  return out;
}
function jsonScript(obj) {
  return '<script type="application/ld+json">' + JSON.stringify(obj).replace(/</g, '\\u003c') + '</script>';
}
function getGuideUrl(guide) {
  return origin + '/guides/' + guide.slug + '/';
}
function renderGuide(guide, allGuides) {
  const pagePath = '/guides/' + guide.slug + '/';
  const articleUrl = origin + pagePath;
  const sections = (guide.sections || []).map((section, i) => {
    const id = slugify(section.heading) + (i ? '-' + (i + 1) : '');
    const points = (section.points || []).map((item) => '<li>' + esc(item) + '</li>').join('');
    return {
      id,
      heading: section.heading,
      html: '<section id="' + esc(id) + '" class="scroll-mt-24 mt-10"><h2 class="mb-3 text-2xl font-semibold tracking-tight text-slate-900">' + esc(section.heading) + '</h2><p class="leading-7 text-slate-700">' + esc(section.body) + '</p>' + (points ? '<ul class="mt-4 list-disc space-y-2 pl-6 text-slate-700">' + points + '</ul>' : '') + '</section>'
    };
  });
  const toc = sections.length ? '<nav class="mt-7 rounded-2xl border border-slate-200 bg-white p-5 md:p-6" aria-label="Table of contents"><details open><summary class="cursor-pointer font-semibold text-slate-900">On this page</summary><ol class="mt-3 grid gap-2 sm:grid-cols-2">' + sections.map((s,i) => '<li><a class="text-sm font-medium text-blue-700 underline decoration-blue-200 underline-offset-4 hover:text-blue-900" href="#' + esc(s.id) + '">' + esc(s.heading) + '</a></li>').join('') + '</ol></details></nav>' : '';
  const faqs = (guide.faqs || []).map((faq) => '<details class="rounded-xl border border-slate-200 bg-white p-4"><summary class="cursor-pointer font-semibold text-slate-900">' + esc(faq.q) + '</summary><p class="mt-3 leading-7 text-slate-700">' + esc(faq.a) + '</p></details>').join('');
  const sources = (guide.sources || data.sources || []).map((s) => '<li><a class="underline decoration-slate-400 underline-offset-4" href="' + esc(s.url) + '" target="_blank" rel="noopener noreferrer">' + esc(s.label) + '</a>' + (s.note ? ' — ' + esc(s.note) : '') + '</li>').join('');
  const org = {'@type':'Organization',name:'SKM Studio Network',url:origin + '/'};
  const articleSchema = {'@context':'https://schema.org','@type':'Article',headline:guide.title,description:guide.description,datePublished:guide.datePublished || published,dateModified:guide.dateModified || published,inLanguage:'en-IN',mainEntityOfPage:articleUrl,author:org,publisher:org,isAccessibleForFree:true};
  const faqSchema = {'@context':'https://schema.org','@type':'FAQPage',mainEntity:(guide.faqs || []).map((f)=>({'@type':'Question',name:f.q,acceptedAnswer:{'@type':'Answer',text:f.a}}))};
  const breadcrumbSchema = {'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:[{'@type':'ListItem',position:1,name:'Home',item:origin+'/'},{'@type':'ListItem',position:2,name:'Guides',item:origin+'/guides/'},{'@type':'ListItem',position:3,name:guide.title,item:articleUrl}]};
  const related = allGuides.filter((g) => g.slug !== guide.slug);
  const relatedHtml = related.length ? '<section class="mt-10"><h2 class="mb-4 text-xl font-semibold text-slate-900">More CNG planning guides</h2><div class="grid gap-3 sm:grid-cols-2">' + related.map((g) => '<a class="rounded-xl border border-slate-200 bg-white p-4 no-underline hover:border-blue-300" href="/guides/' + esc(g.slug) + '/"><span class="block font-semibold text-slate-900">' + esc(g.title) + '</span><span class="mt-2 block text-sm leading-6 text-slate-600">' + esc(g.description) + '</span></a>').join('') + '</div></section>' : '';
  const category = guide.categoryLabel || data.categoryLabel || 'location';
  return '<!doctype html><html lang="en-IN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>' + esc(guide.title) + ' | ' + esc(data.siteName) + '</title><meta name="description" content="' + esc(guide.description) + '">' +
    '<meta name="robots" content="index,follow"><link rel="canonical" href="' + esc(articleUrl) + '">' +
    '<link rel="manifest" href="/manifest.webmanifest"><link rel="stylesheet" href="/assets/tailwind.css"><meta name="theme-color" content="#2563eb">' +
    '<meta property="og:type" content="article"><meta property="og:title" content="' + esc(guide.title) + '"><meta property="og:description" content="' + esc(guide.description) + '">' +
    '<meta property="og:url" content="' + esc(articleUrl) + '"><meta name="twitter:card" content="summary">' +
    jsonScript(articleSchema) + jsonScript(faqSchema) + jsonScript(breadcrumbSchema) + '</head><body class="min-h-screen bg-slate-50 text-slate-800 antialiased">' +
    '<header class="border-b border-slate-200 bg-white"><div class="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-4"><a class="font-semibold text-blue-700 underline" href="/">← ' + esc(data.siteName) + '</a><a class="text-sm font-medium text-slate-600 underline" href="/guides/">All guides</a></div></header>' +
    '<main class="mx-auto max-w-4xl px-4 py-8 md:py-12"><nav class="mb-6 text-sm text-slate-500" aria-label="Breadcrumb"><a class="underline" href="/">Home</a> / <a class="underline" href="/guides/">Guides</a> / <span>' + esc(guide.title) + '</span></nav>' +
    '<article><header class="mb-8"><p class="mb-2 text-sm font-semibold uppercase tracking-wide text-blue-700">' + esc(guide.kicker || 'India location guide') + '</p><h1 class="text-3xl font-bold tracking-tight text-slate-950 md:text-4xl">' + esc(guide.title) + '</h1>' +
    '<p class="mt-4 text-lg leading-8 text-slate-700">' + esc(guide.intro) + '</p><p class="mt-3 text-xs text-slate-500">Editorial guide · Reviewed ' + esc(guide.dateModified || published) + ' · Confirm time-sensitive details with the provider before travelling.</p></header>' +
    toc + sections.map((s) => s.html).join('') +
    '<section class="mt-10 rounded-2xl border border-blue-100 bg-blue-50 p-5 md:p-6"><h2 class="text-xl font-semibold text-slate-950">Use the live ' + esc(category) + ' map</h2>' +
    '<p class="mt-2 leading-7 text-slate-700">Return to the map to search around your location or choose a city. Check the displayed name, address, operating information and service details before setting out. A map result is a discovery aid, not a guarantee that a place is open, available or officially endorsed.</p>' +
    '<a class="mt-4 inline-flex rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white no-underline hover:bg-blue-800" href="/">Open ' + esc(data.siteName) + ' map</a></section>' +
    relatedHtml +
    (faqs ? '<section class="mt-10"><h2 class="mb-4 text-2xl font-semibold text-slate-900">Common questions</h2><div class="space-y-3">' + faqs + '</div></section>' : '') +
    '<section class="mt-10"><h2 class="mb-3 text-xl font-semibold text-slate-900">Sources and further checks</h2><ul class="list-disc space-y-2 pl-6 text-sm leading-6 text-slate-700">' +
    '<li><a class="underline" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap attribution and data licence</a> — map data can be incomplete or out of date.</li>' + sources + '</ul>' +
    '<p class="mt-5 text-sm leading-6 text-slate-600">This guide is general information, not a substitute for confirmation from the relevant business, public authority or qualified professional. We do not invent ratings, opening hours, prices, availability or official affiliations. Where a detail is not shown, contact the provider or check its official channel.</p></section>' +
    '</article></main><footer class="mt-12 border-t border-slate-200 bg-white"><div class="mx-auto max-w-4xl px-4 py-6 text-sm text-slate-500">© ' + esc(data.siteName) + ' · Map data attribution: OpenStreetMap contributors</div></footer><script src="/js/pwa-register.js" defer></script></body></html>';
}

const guides = [data, ...(Array.isArray(data.relatedGuides) ? data.relatedGuides : [])];
for (const guide of guides) {
  if (!guide.slug || !guide.title || !guide.description || !Array.isArray(guide.sections)) {
    throw new Error('Invalid guide data: every guide needs slug, title, description and sections.');
  }
  const guideDir = path.join(root,'guides',guide.slug);
  await mkdir(guideDir,{recursive:true});
  await writeFile(path.join(guideDir,'index.html'),renderGuide(guide,guides));
}

const guidesUrl = origin + '/guides/';
const guidesIndexSchema = {'@context':'https://schema.org','@type':'CollectionPage','name':data.siteName + ' Guides','url':guidesUrl,'mainEntity':{'@type':'ItemList','itemListElement':guides.map((g,i)=>({'@type':'ListItem',position:i+1,name:g.title,url:getGuideUrl(g)}))}};
const cards = guides.map((g) => '<a class="group rounded-2xl border border-slate-200 bg-white p-5 no-underline transition hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-sm" href="/guides/' + esc(g.slug) + '/"><p class="text-xs font-semibold uppercase tracking-wide text-blue-700">' + esc(g.kicker || 'Practical guide') + '</p><h2 class="mt-2 text-lg font-semibold text-slate-950 group-hover:text-blue-800">' + esc(g.title) + '</h2><p class="mt-2 text-sm leading-6 text-slate-600">' + esc(g.description) + '</p><span class="mt-4 inline-flex text-sm font-semibold text-blue-700">Read guide →</span></a>').join('');
const guideIndexHtml = '<!doctype html><html lang="en-IN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
  '<title>Guides and practical checklists | ' + esc(data.siteName) + '</title><meta name="description" content="Practical, source-linked guides for using ' + esc(data.siteName) + ' and checking location details before travelling.">' +
  '<meta name="robots" content="index,follow"><link rel="canonical" href="' + esc(guidesUrl) + '"><link rel="manifest" href="/manifest.webmanifest"><link rel="stylesheet" href="/assets/tailwind.css">' +
  '<meta property="og:type" content="website"><meta property="og:title" content="Guides | ' + esc(data.siteName) + '"><meta property="og:url" content="' + esc(guidesUrl) + '">' + jsonScript(guidesIndexSchema) +
  '</head><body class="min-h-screen bg-slate-50 text-slate-800 antialiased"><header class="border-b border-slate-200 bg-white"><div class="mx-auto max-w-5xl px-4 py-4"><a class="font-semibold text-blue-700 underline" href="/">← ' + esc(data.siteName) + '</a></div></header>' +
  '<main class="mx-auto max-w-5xl px-4 py-10 md:py-14"><nav class="mb-6 text-sm text-slate-500" aria-label="Breadcrumb"><a class="underline" href="/">Home</a> / <span>Guides</span></nav><header class="mb-8 max-w-3xl"><p class="text-sm font-semibold uppercase tracking-wide text-blue-700">Practical resources</p><h1 class="mt-2 text-3xl font-bold tracking-tight text-slate-950 md:text-4xl">' + esc(data.siteName) + ' guides</h1><p class="mt-4 text-lg leading-8 text-slate-700">Useful checklists and explanations for planning a visit, understanding the map and checking important details with the relevant provider.</p></header>' +
  '<div class="grid gap-4 md:grid-cols-2">' + cards + '</div><p class="mt-8 text-sm leading-6 text-slate-500">Listings and operating details can change. Confirm directly with the provider or relevant authority before travelling.</p></main><footer class="border-t border-slate-200 bg-white"><div class="mx-auto max-w-5xl px-4 py-6 text-sm text-slate-500">© ' + esc(data.siteName) + '</div></footer></body></html>';
await mkdir(path.join(root,'guides'),{recursive:true});
await writeFile(path.join(root,'guides','index.html'),guideIndexHtml);

const allHtml = (await walk(root)).filter((file) => file.toLowerCase().endsWith('.html'));
const sitemapUrls = [];
for (const file of allHtml) {
  const relative = path.relative(root,file).split(path.sep).join('/');
  if (relative === '404.html' || relative.startsWith('sitemap/')) continue;
  let html = await readFile(file,'utf8');
  if (/name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(html)) continue;
  const urlPath = relative === 'index.html' ? '/' : relative.endsWith('/index.html') ? '/' + relative.slice(0,-10) + '/' : '/' + relative;
  const canonical = origin + urlPath;
  const canonicalTag = '<link rel="canonical" href="' + canonical + '">';
  if (/<link\b[^>]*rel=["']canonical["']/i.test(html)) html = html.replace(/<link\b[^>]*rel=["']canonical["'][^>]*>/i,canonicalTag);
  else html = html.replace(/<\/head>/i,'  ' + canonicalTag + '\n</head>');
  if (!/<link\b[^>]*href=["']\/assets\/tailwind\.css["']/i.test(html)) html = html.replace(/<\/head>/i,'  <link rel="stylesheet" href="/assets/tailwind.css">\n</head>');
  if (relative === 'index.html') {
    const homeCards = '<section data-seo-guide-link class="mx-auto my-8 max-w-5xl rounded-2xl border border-slate-200 bg-white p-5 md:p-7"><div class="flex flex-wrap items-start justify-between gap-3"><div><p class="text-xs font-semibold uppercase tracking-wide text-blue-700">Practical guides</p><h2 class="mt-2 text-xl font-semibold text-slate-900">' + esc(data.guideCardTitle || (data.siteName + ' guides')) + '</h2><p class="mt-2 max-w-2xl leading-7 text-slate-700">' + esc(data.guideCardDescription || 'Practical guidance and checklists for planning your visit.') + '</p></div><a class="text-sm font-semibold text-blue-700 underline" href="/guides/">Browse all guides</a></div><div class="mt-4 grid gap-3 sm:grid-cols-2">' + guides.map((g) => '<a class="rounded-xl border border-slate-200 p-4 no-underline hover:border-blue-300" href="/guides/' + esc(g.slug) + '/"><span class="block font-semibold text-slate-900">' + esc(g.title) + '</span><span class="mt-1 block text-sm text-slate-600">' + esc(g.description) + '</span></a>').join('') + '</div></section>';
    if (/data-seo-guide-link/.test(html)) html = html.replace(/<section data-seo-guide-link[\s\S]*?<\/section>/,homeCards);
    else html = html.replace(/<\/body>/i,homeCards + '\n<script src="/js/pwa-register.js" defer></script>\n</body>');
  }
  await writeFile(file,html);
  sitemapUrls.push(origin + urlPath);
}
const unique = [...new Set(sitemapUrls)].sort();
const sitemap = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + unique.map((url)=>'  <url><loc>' + xml(url) + '</loc></url>').join('\n') + '\n</urlset>\n';
await writeFile(path.join(root,'sitemap.xml'),sitemap);
const robotsPath = path.join(root,'robots.txt');
let robots = await exists(robotsPath) ? await readFile(robotsPath,'utf8') : 'User-agent: *\nAllow: /\n';
robots = robots.replace(/^Sitemap:\s*.*$/gmi,'').trimEnd() + '\nSitemap: ' + origin + '/sitemap.xml\n';
await writeFile(robotsPath,robots);
console.log(JSON.stringify({site:data.siteName,guideCount:guides.length,guidesIndex:guidesUrl,htmlPages:allHtml.length,sitemapUrls:unique.length,tableOfContents:'enabled',structuredData:['Article','FAQPage','BreadcrumbList','CollectionPage','ItemList'],canonicalOrigin:origin}));
