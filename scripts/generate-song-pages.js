
import fs from 'node:fs/promises';
import path from 'node:path';

const SITE_URL = 'https://jobdagar.github.io';
const SITE_BASE = '/PunjabMusic.in/';

const HOME_URL = `${SITE_URL}${SITE_BASE}`;
const SITEMAP_URL = `${HOME_URL}sitemap.xml`;

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY;

function slugify(value) {
  return String(value || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function baseSlug(song) {
  return slugify(song.title) ||
    `song-${String(song.id || '').slice(0, 8)}`;
}

function getSongSlug(song, songs) {
  const base = baseSlug(song);

  const duplicates = songs.filter(
    item => baseSlug(item) === base
  );

  if (duplicates.length > 1) {
    return `${base}-${String(song.id).slice(0, 8)}`;
  }

  return base;
}

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeXml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function setMeta(html, attribute, key, value) {
  const escapedKey = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  const regex = new RegExp(
    `<meta\\s+[^>]*${attribute}=["']${escapedKey}["'][^>]*>`,
    'i'
  );

  const tag = `<meta ${attribute}="${key}" content="${escapeHtml(value)}" />`;

  if (regex.test(html)) {
    return html.replace(regex, tag);
  }

  return html.replace(
    '</head>',
    `  ${tag}\n  </head>`
  );
}

function setCanonical(html, url) {
  const tag = `<link rel="canonical" href="${escapeHtml(url)}" />`;

  const regex = /<link\s+[^>]*rel=["']canonical["'][^>]*>/i;

  if (regex.test(html)) {
    return html.replace(regex, tag);
  }

  return html.replace('</head>', `  ${tag}\n  </head>`);
}

function validImageUrl(value) {
  try {
    const url = new URL(value);

    return ['http:', 'https:'].includes(url.protocol)
      ? url.href
      : '';
  } catch {
    return '';
  }
}

async function generateSeoFiles(songUrls = []) {
  const urls = [...new Set([HOME_URL, ...songUrls])];

  const sitemapEntries = urls.map(url => `
  <url>
    <loc>${escapeXml(url)}</loc>
  </url>`).join('');

  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapEntries}
</urlset>`;

  await fs.writeFile(
    path.resolve('dist/sitemap.xml'),
    sitemap,
    'utf8'
  );

  const robots = `User-agent: *
Allow: /

Sitemap: ${SITEMAP_URL}
`;

  await fs.writeFile(
    path.resolve('dist/robots.txt'),
    robots,
    'utf8'
  );

  console.log(`Sitemap generated with ${urls.length} URLs.`);
  console.log('robots.txt generated successfully.');
}

async function main() {
  const templatePath = path.resolve('dist/index.html');

  let template;

  try {
    template = await fs.readFile(templatePath, 'utf8');
  } catch {
    throw new Error('dist/index.html not found. Run Vite build first.');
  }

  if (!supabaseUrl || !supabaseKey) {
    console.warn(
      'Supabase environment variables missing. Only homepage sitemap generated.'
    );

    await generateSeoFiles();
    return;
  }

  const response = await fetch(
    `${supabaseUrl.replace(/\/$/, '')}/rest/v1/songs?select=id,title,artist,category,cover_url,created_at&order=created_at.desc`,
    {
      headers: {
        apikey: supabaseKey,
        Authorization: `Bearer ${supabaseKey}`
      }
    }
  );

  if (!response.ok) {
    throw new Error(
      `Supabase request failed: ${response.status} ${await response.text()}`
    );
  }

  const songs = await response.json();

  if (!Array.isArray(songs)) {
    throw new Error('Invalid songs response from Supabase.');
  }

  let generated = 0;
  const songUrls = [];

  for (const song of songs) {
    const slug = getSongSlug(song, songs);

    const title = song.title || 'Untitled Song';
    const artist = song.artist || 'Unknown Artist';

    const pageTitle =
      `${title} - ${artist} | PunjabMusic.in`;

    const description =
      `Listen to ${title} by ${artist} on PunjabMusic.in. Discover Punjabi, Haryanvi, Rajasthani, DJ and Bollywood music.`;

    const songUrl =
      `${HOME_URL}song/${encodeURIComponent(slug)}/`;

    const imageUrl = validImageUrl(song.cover_url);

    let html = template;

    html = html.replace(
      /<title>[\s\S]*?<\/title>/i,
      `<title>${escapeHtml(pageTitle)}</title>`
    );

    html = setMeta(html, 'name', 'description', description);

    html = setMeta(html, 'property', 'og:type', 'website');
    html = setMeta(html, 'property', 'og:site_name', 'PunjabMusic.in');
    html = setMeta(html, 'property', 'og:title', pageTitle);
    html = setMeta(html, 'property', 'og:description', description);
    html = setMeta(html, 'property', 'og:url', songUrl);

    html = setMeta(
      html,
      'name',
      'twitter:card',
      imageUrl ? 'summary_large_image' : 'summary'
    );

    html = setMeta(html, 'name', 'twitter:title', pageTitle);
    html = setMeta(html, 'name', 'twitter:description', description);

    if (imageUrl) {
      html = setMeta(html, 'property', 'og:image', imageUrl);
      html = setMeta(html, 'name', 'twitter:image', imageUrl);
    }

    html = setCanonical(html, songUrl);

    const outputDir = path.resolve('dist/song', slug);

    await fs.mkdir(outputDir, { recursive: true });

    await fs.writeFile(
      path.join(outputDir, 'index.html'),
      html,
      'utf8'
    );

    songUrls.push(songUrl);
    generated++;
  }

  await generateSeoFiles(songUrls);

  console.log(`Generated ${generated} song pages.`);
}

main().catch(error => {
  console.error('Song page generation failed:', error);
  process.exitCode = 1;
});
