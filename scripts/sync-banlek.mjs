import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const OUTPUT_PATH = path.join(ROOT_DIR, 'public', 'data', 'events.json');

const CONFIG = {
  slug: process.env.BANLEK_SLUG || 'mazinhafotografias',
  fallbackPhotographerId: Number(process.env.BANLEK_PHOTOGRAPHER_ID || 4656127),
  graphqlEndpoint: 'https://graphql.banlek.com/graphql',
  itemsPerPage: 48,
  maxPages: 30,
};

const FALLBACK_PROFILE = {
  name: 'Mazinha Fotografias',
  slug: CONFIG.slug,
  photographerId: CONFIG.fallbackPhotographerId,
  city: 'Quixadá - CE',
  banlekUrl: `https://banlek.com/${CONFIG.slug}`,
  whatsappUrl: 'https://wa.me/5588999563800',
  whatsappNumber: '5588999563800',
  instagramUrl: 'https://instagram.com/mazinhafotografias',
  instagramHandle: '@mazinhafotografias',
  facebookUrl: 'https://www.facebook.com/mazinha.nogueira?locale=pt_BR',
  logoUrl: 'https://d2hk32cswy6zx7.cloudfront.net/fotografos/v2_1750a809-84b9-450b-b7b0-6158d4f93125.png',
  avatarUrl: 'https://d2hk32cswy6zx7.cloudfront.net/fotografos/v2_129d60c9-7f58-4b29-a2f4-df581aa2482e.jpg',
  faviconUrl: 'https://d2hk32cswy6zx7.cloudfront.net/fotografos/v2_6282e0ee-a52e-4a95-8236-03ebc029641d.png',
};

const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36';

const ALBUMS_QUERY = `
query GetPhotographerAlbums($id_fotografo: Int, $nav: NavInput) {
  albuns(id_fotografo: $id_fotografo, nav: $nav) {
    items {
      id
      slug
      titulo
      categorias
      capa {
        img
        thumb
      }
      data_inicio
      endereco_completo {
        local
        bairro
        cidade
        estado
      }
      gratis
      oculto_banlek
      fotos_filtros {
        facial
      }
    }
    metadata {
      totalItems
      currentPage
      hasMorePages
    }
  }
}
`;

function normalizeText(value = '') {
  return String(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function cleanTitle(raw = '') {
  return String(raw).replace(/\s+/g, ' ').trim();
}

function classifyEventTag(title, category = '') {
  const haystack = `${normalizeText(title)} ${normalizeText(category)}`;

  if (
    /\b(corrida|maratona|meia maratona|run|running|km|5k|10k|21k|pedal|ciclismo|bike|mtb|trilha|futebol|futsal|volei|basquete|beach tennis|esporte|esportivo|torneio|campeonato|copa|crossfit|natacao|atletismo)\b/.test(
      haystack
    )
  ) {
    return 'Corridas & Esportes';
  }

  if (
    /\b(formatura|abc|colacao|encerramento|escola|colegio|turma|9 ?o? ano|3 ?o? ano|terceirao|pre-escola|educacao infantil|aula da saudade|diplomacao|cerimonia do|estetoscopio|jaleco|capacete)\b/.test(
      haystack
    )
  ) {
    return 'Formaturas & ABC';
  }

  if (
    /\b(batizado|batismo|crisma|eucaristia|comunhao|missa|paroquia|igreja|casamento|noivado|bodas|primeira comunhao|catequese)\b/.test(
      haystack
    )
  ) {
    return 'Religiosos';
  }

  return 'Eventos Sociais';
}

function formatLocation(addr) {
  if (!addr) return '';
  const parts = [];
  if (addr.cidade) parts.push(addr.cidade.trim());
  if (addr.estado) parts.push(addr.estado.trim());
  if (parts.length > 0) return parts.join(' - ');
  if (addr.local) return addr.local.trim();
  return '';
}

function extractDateIso(rawDate) {
  if (!rawDate) return '';
  const match = String(rawDate).match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : '';
}

function extractProfileFromHtml(html) {
  const profile = { ...FALLBACK_PROFILE };

  const idMatch = html.match(/\\"photographerId\\":(\d+)/) || html.match(/"photographerId":(\d+)/);
  if (idMatch) {
    profile.photographerId = Number(idMatch[1]);
  }

  const logoMatch =
    html.match(/\\"customLogo\\":\\"(https?:\/\/[^"\\]+)\\"/) ||
    html.match(/"customLogo":"(https?:\/\/[^"]+)"/);
  if (logoMatch) {
    profile.logoUrl = logoMatch[1];
  }

  const ogImageMatch = html.match(/property="og:image"[^>]*content="([^"]+)"/i);
  if (ogImageMatch) {
    profile.avatarUrl = ogImageMatch[1];
  }

  const waMatch = html.match(/https:\/\/wa\.me\/(\d+)/);
  if (waMatch) {
    profile.whatsappNumber = waMatch[1];
    profile.whatsappUrl = `https://wa.me/${waMatch[1]}`;
  }

  const igMatch = html.match(/https:\/\/instagram\.com\/([a-zA-Z0-9._]+)/);
  if (igMatch) {
    profile.instagramUrl = `https://instagram.com/${igMatch[1]}`;
    profile.instagramHandle = `@${igMatch[1]}`;
  }

  const fbMatch = html.match(/https:\/\/(?:www\.)?facebook\.com\/([a-zA-Z0-9._-]+)/);
  if (fbMatch) {
    profile.facebookUrl = `https://www.facebook.com/${fbMatch[1]}?locale=pt_BR`;
  }

  return profile;
}

async function fetchProfile() {
  const profileUrl = `https://banlek.com/${CONFIG.slug}`;
  try {
    const res = await fetch(profileUrl, {
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'pt-BR,pt;q=0.9,en;q=0.8',
      },
    });
    if (!res.ok) {
      console.warn(`Aviso: perfil retornou HTTP ${res.status}, usando perfil padrão.`);
      return { ...FALLBACK_PROFILE };
    }
    const html = await res.text();
    return extractProfileFromHtml(html);
  } catch (err) {
    console.warn(`Aviso: não foi possível ler HTML do perfil (${err.message}), usando perfil padrão.`);
    return { ...FALLBACK_PROFILE };
  }
}

async function fetchAllAlbums(photographerId) {
  const allItems = [];
  let page = 1;
  let hasMorePages = true;

  while (hasMorePages && page <= CONFIG.maxPages) {
    const res = await fetch(CONFIG.graphqlEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Origin: 'https://banlek.com',
        Referer: `https://banlek.com/${CONFIG.slug}`,
        'User-Agent': USER_AGENT,
      },
      body: JSON.stringify({
        query: ALBUMS_QUERY,
        variables: {
          id_fotografo: photographerId,
          nav: {
            page,
            itemsPerPage: CONFIG.itemsPerPage,
          },
        },
      }),
    });

    if (!res.ok) {
      throw new Error(`Erro HTTP ${res.status} ao consultar GraphQL do Banlek (página ${page})`);
    }

    const payload = await res.json();
    if (payload.errors?.length) {
      throw new Error(`Erro GraphQL: ${payload.errors.map((e) => e.message).join('; ')}`);
    }

    const albuns = payload.data?.albuns;
    if (!albuns) {
      throw new Error('Resposta inesperada do Banlek: campo data.albuns ausente.');
    }

    const items = albuns.items || [];
    allItems.push(...items);

    hasMorePages = Boolean(albuns.metadata?.hasMorePages) && items.length > 0;
    page += 1;
  }

  return allItems;
}

function mapAlbums(rawItems) {
  const seen = new Set();
  const events = [];

  for (const item of rawItems) {
    if (!item || !item.slug) continue;
    if (item.oculto_banlek) continue;
    if (seen.has(item.id)) continue;
    seen.add(item.id);

    const title = cleanTitle(item.titulo || 'Evento sem título');
    const category = cleanTitle(item.categorias || 'Eventos');
    const date = item.data_inicio || '';
    const dateIso = extractDateIso(date);

    events.push({
      id: Number(item.id),
      slug: item.slug,
      title,
      url: `https://banlek.com/album/${item.slug}`,
      date,
      dateIso,
      cover: item.capa?.thumb || item.capa?.img || '',
      coverFull: item.capa?.img || item.capa?.thumb || '',
      category,
      tag: classifyEventTag(title, category),
      location: formatLocation(item.endereco_completo),
      facial: Boolean(item.fotos_filtros?.facial),
      free: Boolean(item.gratis),
    });
  }

  events.sort((a, b) => {
    const dateCmp = (b.date || '').localeCompare(a.date || '');
    if (dateCmp !== 0) return dateCmp;
    return b.id - a.id;
  });

  return events;
}

function readPreviousData() {
  if (!fs.existsSync(OUTPUT_PATH)) return null;
  try {
    return JSON.parse(fs.readFileSync(OUTPUT_PATH, 'utf8'));
  } catch {
    return null;
  }
}

async function main() {
  const stampOnly = process.argv.includes('--stamp-only');
  if (stampOnly) {
    const previous = readPreviousData();
    if (!previous) {
      throw new Error('events.json não encontrado para atualizar o horário.');
    }
    previous.updatedAt = new Date().toISOString();
    fs.writeFileSync(OUTPUT_PATH, JSON.stringify(previous, null, 2) + '\n', 'utf8');
    console.log(`Horário de verificação atualizado em ${path.relative(ROOT_DIR, OUTPUT_PATH)}: ${previous.updatedAt}`);
    return;
  }

  const forceWrite = process.argv.includes('--force');
  console.log(`Sincronizando eventos do Banlek para "${CONFIG.slug}"...`);

  const profile = await fetchProfile();
  console.log(`Perfil: ${profile.name} (photographerId: ${profile.photographerId})`);

  const rawItems = await fetchAllAlbums(profile.photographerId);
  const events = mapAlbums(rawItems);
  console.log(`Total de eventos públicos encontrados: ${events.length}`);

  const previous = readPreviousData();
  const previousIds = new Set((previous?.events || []).map((e) => e.id));
  const newEvents = events.filter((e) => !previousIds.has(e.id));

  const nextComparable = JSON.stringify({ profile, totalEvents: events.length, events });
  const prevComparable = previous
    ? JSON.stringify({
        profile: previous.profile,
        totalEvents: previous.totalEvents,
        events: previous.events,
      })
    : null;

  if (!forceWrite && prevComparable === nextComparable) {
    console.log('Nenhuma alteração nos eventos desde a última sincronização.');
    return;
  }

  const output = {
    updatedAt: new Date().toISOString(),
    totalEvents: events.length,
    profile,
    events,
  };

  fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });
  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(output, null, 2) + '\n', 'utf8');

  console.log(`Arquivo atualizado com sucesso: ${path.relative(ROOT_DIR, OUTPUT_PATH)}`);
  if (previous && newEvents.length > 0) {
    console.log(`Novos eventos detectados (${newEvents.length}):`);
    for (const ev of newEvents) {
      console.log(`  + ${ev.title} (${ev.dateIso || 'sem data'}) -> ${ev.url}`);
    }
  } else if (events.length > 0) {
    console.log(`Evento mais recente: ${events[0].title} (${events[0].dateIso || 'sem data'})`);
  }
}

main().catch((err) => {
  console.error('Erro na sincronização com o Banlek:', err);
  process.exit(1);
});
