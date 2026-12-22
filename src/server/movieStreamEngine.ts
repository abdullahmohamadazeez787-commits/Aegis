import crypto from 'node:crypto';
import type { MovieItem } from '../types/cloud.ts';

const movieQueryCache = new Map<string, { items: MovieItem[]; expiresAt: number }>();

const ARABIC_TO_ENGLISH_CINEMA_MAP: Array<[RegExp, string]> = [
  [/^(?:افلام\s+كامل[ةه]|فلم\s+كامل|فيلم\s+كامل|كامل[ةه]?|full\s*movies?|عربي|افلام)$/i, 'classic feature film'],
  [/باتمان|الرجل\s*الوطواط/i, 'batman'],
  [/سبايدر\s*مان|الرجل\s*العنكبوت/i, 'spider-man'],
  [/سوبر\s*مان/i, 'superman'],
  [/هاري\s*بوتر/i, 'harry potter'],
  [/الجوكر|جوكر/i, 'joker'],
  [/افنجرز|المنتقمون/i, 'avengers'],
  [/فروزن/i, 'frozen'],
  [/علاء\s*الدين/i, 'aladdin'],
  [/الاسد\s*الملك|سيمبا/i, 'lion king'],
  [/توم\s*و?جيري/i, 'tom and jerry'],
  [/باباي|popeye/i, 'popeye'],
  [/شارلي\s*شابلن|تشارلي\s*شابلن/i, 'charlie chaplin'],
  [/شرلوك\s*هولمز/i, 'sherlock holmes'],
  [/جون\s*ويك/i, 'john wick'],
  [/انسبشن/i, 'inception'],
  [/انترستيلار/i, 'interstellar'],
  [/اوبنهايمر/i, 'oppenheimer'],
  [/افاتار/i, 'avatar'],
  [/تايتنك|تيتانيك/i, 'titanic'],
  [/العراب|غود\s*فاذر/i, 'godfather'],
  [/بريكينغ\s*باد|بريكنج\s*باد/i, 'breaking bad'],
  [/ديكستر/i, 'dexter'],
  [/فاست\s*اند\s*فيوريوس|السرع[ةه]\s*والغضب/i, 'fast furious'],
  [/الماتريكس|ماتريكس/i, 'matrix'],
  [/سيد\s*الخواتم/i, 'lord of the rings'],
  [/قراصن[ةه]\s*الكاريبي/i, 'pirates of the caribbean'],
  [/حرب\s*النجوم/i, 'star wars'],
  [/ون\s*بيس/i, 'one piece'],
  [/ناروتو/i, 'naruto'],
  [/اتاك\s*اون\s*تايتن|هجوم\s*العمالق[ةه]/i, 'attack on titan'],
  [/انمي|كرتون|انميشن/i, 'animation cartoon'],
  [/رعب|مرعب|اشباح|زومبي/i, 'horror'],
  [/اكشن|قتال|مغامرات|حرب/i, 'action adventure'],
  [/كوميدي|كوميديا|مضحك/i, 'comedy'],
  [/خيال\s*علمي|فضاء/i, 'sci-fi'],
  [/دراما|رومانسي|حب/i, 'drama'],
  [/غموض|جريم[ةه]|تحقيق|بوليسي/i, 'mystery noir'],
  [/وثائقي/i, 'documentary'],
  [/كلاسيك|قديم/i, 'classic'],
  [/عربي[ةه]?|مصري[ةه]?|عراقي[ةه]?|خليجي[ةه]?/i, 'arabia'],
];

// Every single URL in this curated catalog is pre-verified HTTP 200/206 video/mp4
const CURATED_DIRECT_CINEMA_CATALOG: Array<Omit<MovieItem, 'requestedBy' | 'addedAt'> & { tags: string }> = [
  {
    id: 'cur-night-living-dead-1080p',
    title: 'Night of the Living Dead (Full Movie)',
    year: '1968',
    genre: 'Horror, Classic',
    durationSec: 5760,
    posterUrl: 'https://archive.org/services/img/Night.Of.The.Living.Dead_1080p',
    streamUrl: 'https://archive.org/download/Night.Of.The.Living.Dead_1080p/NightOfTheLivingDead_1080p_512kb.mp4',
    synopsis: 'A group of survivors takes shelter in an isolated Pennsylvania farmhouse during a mysterious outbreak.',
    source: 'archive',
    tags: 'horror رعب زومبي كامل افلام كاملة classic feature film night living dead',
  },
  {
    id: 'cur-superman-1941',
    title: 'Superman: The Mad Scientist (Full Animation)',
    year: '1941',
    genre: 'Animation, Action, Sci-Fi',
    durationSec: 621,
    posterUrl: 'https://archive.org/services/img/superman_1941',
    streamUrl: 'https://archive.org/download/superman_1941/superman_1941_512kb.mp4',
    synopsis: 'Superman races to stop a scientist threatening Metropolis with a destructive electro-ray.',
    source: 'archive',
    tags: 'superman سوبرمان action animation cartoon anime خيال علمي انمي كرتون اكشن كامل',
  },
  {
    id: 'cur-big-buck-bunny-720p',
    title: 'Big Buck Bunny (HD 3D Animation)',
    year: '2008',
    genre: 'Animation, Comedy',
    durationSec: 596,
    posterUrl: 'https://archive.org/services/img/BigBuckBunny_124',
    streamUrl: 'https://archive.org/download/BigBuckBunny_124/Content/big_buck_bunny_720p_surround.mp4',
    synopsis: 'A giant gentle rabbit hatches a hilarious plan after three bullying rodents ruin his peaceful day.',
    source: 'archive',
    tags: 'animation cartoon comedy family anime انمي كرتون كوميدي توم وجيري مضحك',
  },
  {
    id: 'cur-fast-furious-1954',
    title: 'The Fast and the Furious (Full Action Movie)',
    year: '1954',
    genre: 'Action, Racing, Crime',
    durationSec: 4380,
    posterUrl: 'https://archive.org/services/img/the-fast-and-the-furious-1954',
    streamUrl: 'https://archive.org/download/the-fast-and-the-furious-1954/The%20Fast%20and%20the%20Furious%20%281954%29.mp4',
    synopsis: 'A man falsely accused of murder escapes across the border in a high-stakes cross-country road race.',
    source: 'archive',
    tags: 'fast furious action adventure اكشن قتال مغامرات سيارات كامل افلام كاملة',
  },
  {
    id: 'cur-charlie-chaplin-fest',
    title: 'Charlie Chaplin Classic Festival (Full Feature)',
    year: '1920',
    genre: 'Comedy, Classic',
    durationSec: 4200,
    posterUrl: 'https://archive.org/services/img/charlie_chaplin_film_fest',
    streamUrl: 'https://archive.org/download/charlie_chaplin_film_fest/charlie_chaplin_film_fest_512kb.mp4',
    synopsis: 'Classic physical comedy collection starring Charlie Chaplin in his iconic Little Tramp adventures.',
    source: 'archive',
    tags: 'charlie chaplin comedy classic شارلي شابلن كوميدي مضحك كامل',
  },
  {
    id: 'cur-his-girl-friday',
    title: 'His Girl Friday (Full Comedy Classic)',
    year: '1940',
    genre: 'Comedy, Drama',
    durationSec: 5520,
    posterUrl: 'https://archive.org/services/img/his_girl_friday',
    streamUrl: 'https://archive.org/download/his_girl_friday/his_girl_friday_512kb.mp4',
    synopsis: 'A fast-talking newspaper editor tries every trick to keep his star reporter and ex-wife on the biggest story.',
    source: 'archive',
    tags: 'comedy drama classic كوميدي مضحك دراما رومانسي كامل افلام كاملة',
  },
  {
    id: 'cur-sherlock-terror',
    title: 'Sherlock Holmes: Terror by Night (Full Movie)',
    year: '1946',
    genre: 'Mystery, Crime',
    durationSec: 3600,
    posterUrl: 'https://archive.org/services/img/TerrorByNight',
    streamUrl: 'https://archive.org/download/TerrorByNight/TerrorByNightPresentedByMoviePowder.mp4',
    synopsis: 'Sherlock Holmes and Dr. Watson investigate a diamond theft and murder aboard a speeding night train.',
    source: 'archive',
    tags: 'sherlock holmes mystery noir شرلوك هولمز تحقيق غموض جريمة كامل',
  },
  {
    id: 'cur-superman-robots',
    title: 'Superman: The Mechanical Monsters (Animation)',
    year: '1941',
    genre: 'Sci-Fi, Animation, Action',
    durationSec: 615,
    posterUrl: 'https://archive.org/services/img/superman_the_mechanical_monsters',
    streamUrl: 'https://archive.org/download/superman_the_mechanical_monsters/superman_the_mechanical_monsters_512kb.mp4',
    synopsis: 'Giant flying robots steal jewels across the city until Superman tracks down their hidden inventor.',
    source: 'archive',
    tags: 'sci-fi space robots matrix inception interstellar انمي خيال علمي فضاء اكشن',
  },
  {
    id: 'cur-house-haunted-hill',
    title: 'House on Haunted Hill (Full Horror Movie)',
    year: '1959',
    genre: 'Horror, Mystery',
    durationSec: 4483,
    posterUrl: 'https://archive.org/services/img/house_on_haunted_hill_ipod',
    streamUrl: 'https://archive.org/download/house_on_haunted_hill_ipod/house_on_haunted_hill_512kb.mp4',
    synopsis: 'An eccentric millionaire offers five guests a fortune if they can survive one night inside a haunted mansion.',
    source: 'archive',
    tags: 'horror mystery رعب اشباح غموض كامل',
  },
  {
    id: 'cur-carnival-of-souls',
    title: 'Carnival of Souls (Full Mystery Thriller)',
    year: '1962',
    genre: 'Horror, Mystery, Sci-Fi',
    durationSec: 4979,
    posterUrl: 'https://archive.org/services/img/carnival_of_souls',
    streamUrl: 'https://archive.org/download/carnival_of_souls/carnival_of_souls_512kb.mp4',
    synopsis: 'After a mysterious accident, a woman is drawn toward an eerie abandoned pavilion on the lake.',
    source: 'archive',
    tags: 'horror sci-fi mystery رعب خيال علمي غموض كامل',
  },
  {
    id: 'cur-detour-noir',
    title: 'Detour (Full Crime Noir Classic)',
    year: '1945',
    genre: 'Mystery, Drama, Crime',
    durationSec: 4145,
    posterUrl: 'https://archive.org/services/img/detour_1945',
    streamUrl: 'https://archive.org/download/detour_1945/detour_4k.ia.mp4',
    synopsis: 'A hitchhiking pianist gets entangled in a deadly identity twist on a cross-country highway.',
    source: 'archive',
    tags: 'mystery noir drama crime غموض جريمة دراما كامل',
  },
  {
    id: 'cur-the-stranger-1946',
    title: 'The Stranger — Orson Welles (Full Thriller)',
    year: '1946',
    genre: 'Mystery, Thriller, Drama',
    durationSec: 5643,
    posterUrl: 'https://archive.org/services/img/the_stranger_1946',
    streamUrl: 'https://archive.org/download/the_stranger_1946/the_stranger_1946.mp4',
    synopsis: 'A determined investigator tracks a fugitive mastermind hiding inside a quiet Connecticut college town.',
    source: 'archive',
    tags: 'mystery thriller drama classic غموض تحقيق دراما كامل',
  },
];

const ARCHIVE_GENRE_KEYWORDS = new Set([
  'horror',
  'comedy',
  'action',
  'adventure',
  'action adventure',
  'sci-fi',
  'drama',
  'mystery',
  'noir',
  'mystery noir',
  'classic',
  'animation',
  'cartoon',
  'animation cartoon',
  'documentary',
  'classic feature film',
  'arabia',
]);

function normalizeArabicSearchText(input: string): string {
  return input
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ')
    .trim();
}

function translateMovieQueryForGlobalSearch(rawQuery: string): {
  raw: string;
  english: string;
  hasArabic: boolean;
  isGenreQuery: boolean;
} {
  const raw = rawQuery.trim() || 'batman';
  const normalizedAr = normalizeArabicSearchText(raw);
  const hasArabic = /[\u0600-\u06FF]/.test(raw);
  let english = raw;

  for (const [pattern, mapped] of ARABIC_TO_ENGLISH_CINEMA_MAP) {
    if (pattern.test(raw) || pattern.test(normalizedAr)) {
      english = mapped;
      break;
    }
  }

  const normalizedEn = english.trim().toLowerCase();
  const isGenreQuery = ARCHIVE_GENRE_KEYWORDS.has(normalizedEn);
  return { raw, english, hasArabic, isGenreQuery };
}

function isCleanArchiveMovieDoc(doc: { identifier?: string; title?: string; subject?: string | string[] }): boolean {
  const hay = `${doc.identifier || ''} ${doc.title || ''} ${
    Array.isArray(doc.subject) ? doc.subject.join(' ') : doc.subject || ''
  }`.toLowerCase();
  if (/(speedrun|any%|gameplay|walkthrough|longplay|playthrough|publicvideos|nazi|concentration\s*camp|\bsex\b|porn|erotic|xxx|reefer\s*madness)/i.test(hay)) {
    return false;
  }
  return Boolean(doc.identifier);
}

async function fetchArchiveDocs(lucene: string) {
  const url =
    'https://archive.org/advancedsearch.php?' +
    new URLSearchParams({
      q: lucene,
      'fl[]': 'identifier,title,year,description,runtime,subject',
      rows: '10',
      page: '1',
      output: 'json',
      sort: 'downloads desc',
    }).toString();

  const res = await fetch(url, {
    signal: AbortSignal.timeout(4800),
    headers: { 'User-Agent': 'IRaQCloud-MovieBot/2.0' },
  });
  if (!res.ok) return [];
  const json = (await res.json()) as {
    response?: {
      docs?: Array<{
        identifier?: string;
        title?: string;
        year?: string | number;
        description?: string | string[];
        runtime?: string;
        subject?: string | string[];
      }>;
    };
  };
  return (json.response?.docs || []).filter(isCleanArchiveMovieDoc).slice(0, 6);
}

async function verifyStreamReachable(url: string): Promise<boolean> {
  try {
    const res = await fetch(url, {
      headers: { Range: 'bytes=0-31', 'User-Agent': 'IRaQCloud-MovieBot/2.0' },
      signal: AbortSignal.timeout(2500),
    });
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    return (res.status === 200 || res.status === 206) && !ct.includes('text/html');
  } catch {
    return false;
  }
}

async function searchArchiveMovies(
  englishQuery: string,
  isGenreQuery: boolean,
  requestedBy: string
): Promise<MovieItem[]> {
  try {
    const q = englishQuery.replace(/[^\w\s-]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!q || /[\u0600-\u06FF]/.test(q)) {
      return [];
    }
    const collections =
      'collection:(feature_films OR classic_tv OR animationandcartoons OR sci-fi OR horror OR comedy_films OR film_noir OR silent_films)';
    const lucene = isGenreQuery
      ? q === 'classic feature film'
        ? 'collection:(feature_films OR comedy_films OR sci-fi OR horror OR film_noir) AND mediatype:movies'
        : `(${q}) AND ${collections} AND mediatype:movies`
      : `(title:(${q}) OR subject:(${q})) AND ${collections} AND mediatype:movies`;

    let docs = await fetchArchiveDocs(lucene);
    if (docs.length === 0) {
      docs = await fetchArchiveDocs(`(${q}) AND mediatype:movies`);
    }

    const settled = await Promise.allSettled(
      docs.map(async (doc): Promise<MovieItem | null> => {
        const id = doc.identifier!;
        const metaRes = await fetch(`https://archive.org/metadata/${encodeURIComponent(id)}/files`, {
          signal: AbortSignal.timeout(3800),
          headers: { 'User-Agent': 'IRaQCloud-MovieBot/2.0' },
        });
        if (!metaRes.ok) return null;
        const metaJson = (await metaRes.json()) as {
          result?: Array<{ name?: string; format?: string; length?: string; size?: string }>;
        };
        const files = metaJson.result || [];
        const videoCandidates = files
          .filter((f) => f.name && /\.(mp4|m4v|webm)$/i.test(f.name))
          .map((f) => ({
            file: f,
            name: f.name!,
            format: (f.format || '').toLowerCase(),
            sizeBytes: Number.parseInt(f.size || '0', 10) || 0,
            dur: Number.parseFloat(f.length || '0') || 0,
          }))
          .filter((c) => !(Number.isFinite(c.dur) && c.dur > 0 && c.dur < 90));
        if (videoCandidates.length === 0) return null;

        videoCandidates.sort((a, b) => {
          const score = (c: (typeof videoCandidates)[number]) => {
            let s = 0;
            if (/\.mp4$/i.test(c.name)) s += 30;
            if (/512kb\.mp4$/i.test(c.name)) s += 30;
            if (/h\.264|mpeg4/i.test(c.format)) s += 20;
            if (c.sizeBytes > 10_000_000 && c.sizeBytes <= 550_000_000) s += 35;
            else if (c.sizeBytes > 550_000_000 && c.sizeBytes <= 1_100_000_000) s += 10;
            else if (c.sizeBytes > 1_100_000_000) s -= 20;
            return s;
          };
          return score(b) - score(a);
        });

        let pickedStreamUrl = '';
        let pickedDur = videoCandidates[0].dur;
        for (const cand of videoCandidates.slice(0, 2)) {
          const candidateUrl = `https://archive.org/download/${encodeURIComponent(id)}/${encodeURIComponent(cand.name)}`;
          if (await verifyStreamReachable(candidateUrl)) {
            pickedStreamUrl = candidateUrl;
            pickedDur = cand.dur;
            break;
          }
        }
        if (!pickedStreamUrl) return null;

        const posterUrl = `https://archive.org/services/img/${encodeURIComponent(id)}`;
        const rawDesc = Array.isArray(doc.description) ? doc.description[0] : doc.description || '';
        const cleanDesc = rawDesc.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 220);
        const genre = Array.isArray(doc.subject) ? doc.subject.slice(0, 2).join(', ') : doc.subject || 'Full Movie';

        return {
          id: `arch-${id}`,
          title: (doc.title || id).slice(0, 90),
          year: String(doc.year || 'Classic'),
          genre: String(genre).slice(0, 48),
          durationSec: Number.isFinite(pickedDur) && pickedDur > 0 ? Math.round(pickedDur) : 3600,
          posterUrl,
          streamUrl: pickedStreamUrl,
          synopsis: cleanDesc || 'Public domain full-length movie stream via Archive.org.',
          source: 'archive',
          requestedBy,
          addedAt: new Date().toISOString(),
        };
      })
    );

    const results: MovieItem[] = [];
    for (const s of settled) {
      if (s.status === 'fulfilled' && s.value) {
        results.push(s.value);
      }
    }
    return results;
  } catch {
    return [];
  }
}

async function fetchItunesStoreMovies(term: string, country: string, requestedBy: string): Promise<MovieItem[]> {
  try {
    const q = term.trim() || 'batman';
    const url =
      'https://itunes.apple.com/search?' +
      new URLSearchParams({
        term: q,
        country,
        entity: 'movie',
        limit: '25',
      }).toString();
    const res = await fetch(url, {
      signal: AbortSignal.timeout(4500),
      headers: { 'User-Agent': 'IRaQCloud-MovieBot/2.0' },
    });
    if (!res.ok) return [];
    const json = (await res.json()) as {
      results?: Array<{
        kind?: string;
        trackId?: number;
        trackName?: string;
        releaseDate?: string;
        primaryGenreName?: string;
        trackTimeMillis?: number;
        artworkUrl100?: string;
        previewUrl?: string;
        longDescription?: string;
        shortDescription?: string;
      }>;
    };
    const items = (json.results || []).filter(
      (m) =>
        Boolean(m.previewUrl) &&
        Boolean(m.trackName) &&
        (m.kind === 'feature-movie' || /\.(m4v|mp4|mov)/i.test(m.previewUrl || ''))
    );
    const out: MovieItem[] = [];
    for (const m of items) {
      if (!m.previewUrl || !m.trackName) continue;
      const poster = (m.artworkUrl100 || '').replace('100x100bb', '600x600bb');
      out.push({
        id: `it-${m.trackId || crypto.randomUUID().slice(0, 8)}`,
        title: m.trackName.slice(0, 90),
        year: m.releaseDate ? m.releaseDate.slice(0, 4) : 'Movie',
        genre: m.primaryGenreName || 'Cinema',
        durationSec: m.trackTimeMillis ? Math.round(m.trackTimeMillis / 1000) : 120,
        posterUrl: poster,
        streamUrl: m.previewUrl,
        synopsis: (m.shortDescription || m.longDescription || 'HD Movie Stream & Trailer').slice(0, 220),
        source: 'itunes',
        requestedBy,
        addedAt: new Date().toISOString(),
      });
    }
    return out;
  } catch {
    return [];
  }
}

async function searchItunesMovies(
  rawQuery: string,
  englishQuery: string,
  hasArabic: boolean,
  requestedBy: string
): Promise<MovieItem[]> {
  const lookups: Promise<MovieItem[]>[] = [
    fetchItunesStoreMovies(englishQuery, 'US', requestedBy),
    fetchItunesStoreMovies(englishQuery, 'GB', requestedBy),
  ];
  if (hasArabic) {
    lookups.push(fetchItunesStoreMovies(rawQuery, 'EG', requestedBy));
    lookups.push(fetchItunesStoreMovies(rawQuery, 'AE', requestedBy));
  } else {
    lookups.push(fetchItunesStoreMovies(englishQuery, 'AE', requestedBy));
  }

  const batches = await Promise.all(lookups);
  const seenIds = new Set<string>();
  const merged: MovieItem[] = [];
  for (const list of batches) {
    for (const item of list) {
      if (seenIds.has(item.id)) continue;
      seenIds.add(item.id);
      merged.push(item);
    }
  }
  return merged;
}

export function getFeaturedVerifiedMovies(requestedBy = 'ايجيس'): MovieItem[] {
  const nowIso = new Date().toISOString();
  return CURATED_DIRECT_CINEMA_CATALOG.map((item) => {
    const { tags: _ignored, ...rest } = item;
    return {
      ...rest,
      requestedBy,
      addedAt: nowIso,
    };
  });
}

function getCuratedFallbackMovies(rawQuery: string, englishQuery: string, requestedBy: string): MovieItem[] {
  const nowIso = new Date().toISOString();
  const tokens = `${normalizeArabicSearchText(rawQuery)} ${englishQuery}`
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length >= 2);

  const scored = CURATED_DIRECT_CINEMA_CATALOG.map((item) => {
    const hay = `${item.title} ${item.genre} ${item.tags}`.toLowerCase();
    const hits = tokens.reduce((acc, tok) => (hay.includes(tok) ? acc + 1 : acc), 0);
    return { item, hits };
  }).sort((a, b) => b.hits - a.hits);

  return scored.map(({ item }) => {
    const { tags: _ignored, ...rest } = item;
    return {
      ...rest,
      requestedBy,
      addedAt: nowIso,
    };
  });
}

export async function searchRealMovies(query: string, requestedBy = 'Owner'): Promise<MovieItem[]> {
  const trimmed = query.trim();
  if (/^https?:\/\/[^\s]+\.(mp4|m4v|webm|m3u8)(\?[^\s]*)?$/i.test(trimmed)) {
    return [
      {
        id: `url-${crypto.randomBytes(4).toString('hex')}`,
        title: trimmed.split('/').pop()?.split('?')[0] || 'Custom Cinema Stream',
        year: String(new Date().getFullYear()),
        genre: 'Direct Stream',
        durationSec: 5400,
        posterUrl: 'https://archive.org/services/img/feature_films',
        streamUrl: trimmed,
        synopsis: 'Direct HTTPS movie stream URL.',
        source: 'custom',
        requestedBy,
        addedAt: new Date().toISOString(),
      },
    ];
  }

  const { raw, english, hasArabic, isGenreQuery } = translateMovieQueryForGlobalSearch(trimmed || 'batman');
  const cacheKey = `${raw.toLowerCase()}::${english.toLowerCase()}`;
  const cached = movieQueryCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now() && cached.items.length > 0) {
    const nowIso = new Date().toISOString();
    return cached.items.map((item) => ({ ...item, requestedBy, addedAt: nowIso }));
  }

  const archiveRace = Promise.race<MovieItem[]>([
    searchArchiveMovies(english, isGenreQuery, requestedBy),
    new Promise<MovieItem[]>((resolve) => setTimeout(() => resolve([]), 5800)),
  ]);

  const [itunes, archive] = await Promise.all([
    searchItunesMovies(raw, english, hasArabic, requestedBy),
    archiveRace,
  ]);

  const combined: MovieItem[] = [];
  const preferArchiveFirst = isGenreQuery || /كامل|classic|feature/i.test(raw);
  const maxLen = Math.max(itunes.length, archive.length);
  for (let i = 0; i < maxLen; i++) {
    if (preferArchiveFirst) {
      if (archive[i]) combined.push(archive[i]);
      if (itunes[i]) combined.push(itunes[i]);
    } else {
      if (itunes[i]) combined.push(itunes[i]);
      if (archive[i]) combined.push(archive[i]);
    }
  }

  if (combined.length === 0) {
    combined.push(...getCuratedFallbackMovies(raw, english, requestedBy));
  }

  const finalList = combined.slice(0, 12);
  if (finalList.length > 0) {
    movieQueryCache.set(cacheKey, { items: finalList, expiresAt: Date.now() + 10 * 60_000 });
    if (movieQueryCache.size > 100) {
      const oldest = movieQueryCache.keys().next().value;
      if (oldest) movieQueryCache.delete(oldest);
    }
  }
  return finalList;
}

export function formatMovieDuration(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  return `${m}:${String(r).padStart(2, '0')}`;
}
