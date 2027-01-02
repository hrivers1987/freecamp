import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const PORT = Number(process.env.PORT || 3000);
const IS_DEV = process.argv.includes('--dev') || process.env.NODE_ENV === 'development';

const MAX_AREA_DEG2 = 60;
const MAX_SPAN_DEG = 16;
const USER_AGENT = 'Freecamp/1.0 (open-data public-land campsite finder)';
const OVERPASS_ENDPOINTS = (
  process.env.FREECAMP_OVERPASS_ENDPOINTS ||
  'https://overpass-api.de/api/interpreter,https://overpass.private.coffee/api/interpreter,https://overpass.kumi.systems/api/interpreter,https://maps.mail.ru/osm/tools/overpass/api/interpreter'
)
  .split(',')
  .map((endpoint) => endpoint.trim())
  .filter(Boolean);
const USFS_URL =
  process.env.FREECAMP_USFS_URL ||
  'https://apps.fs.usda.gov/arcx/rest/services/EDW/EDW_RecInfraRecreationSites_02/MapServer/0/query';
const BLM_URL =
  process.env.FREECAMP_BLM_URL ||
  'https://gis.blm.gov/arcgis/rest/services/recreation/BLM_Natl_Recreation_Sites_Facilities/MapServer/8/query';
const USFS_DATASET_URL = 'https://data.fs.usda.gov/geodata/edw/datasets.php?xmlKeyword=recreation';
const BLM_DATASET_URL =
  'https://gbp-blm-egis.hub.arcgis.com/datasets/blm-natl-recreation-site-points/about';
const USFS_DISPERSED_URL =
  process.env.FREECAMP_USFS_DISPERSED_URL ||
  'https://apps.fs.usda.gov/arcx/rest/services/EDW/EDW_RecreationOpportunities_01/MapServer/0/query';
const USFS_DISPERSED_DATASET_URL =
  'https://apps.fs.usda.gov/arcx/rest/services/EDW/EDW_RecreationOpportunities_01/MapServer/0';
const AZ_PARKS_URL =
  process.env.FREECAMP_AZ_PARKS_URL ||
  'https://services2.arcgis.com/gdcQ6sUWKP8qwBmV/ArcGIS/rest/services/ParksInArizona/FeatureServer/0/query';
const AZ_PARKS_DATASET_URL =
  'https://services2.arcgis.com/gdcQ6sUWKP8qwBmV/ArcGIS/rest/services/ParksInArizona/FeatureServer/0';
const BLM_CAMPSITE_URL = 'https://gis.blm.gov/arcgis/rest/services/recreation/BLM_Natl_Recs_pts/MapServer';
const FED_FREE_FILE = path.join(__dirname, 'data', 'free-fed-campgrounds.json');
const FED_FREE_DATASET_URL = 'https://campsiteatlas.com/data/campgrounds';
const AA_FREE_FILE = path.join(__dirname, 'data', 'free-american-adventurer.json');
const AA_DATASET_URL = 'https://davelalande.com/data';
const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/search';
const PHOTON_URL = 'https://photon.komoot.io/api/';
const ARCGIS_GEOCODE_URL =
  'https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates';
const WIKIPEDIA_GEO_URL = 'https://en.wikipedia.org/w/api.php';

/* ------------------------------------------------------------------ */
/* Small utilities                                                     */
/* ------------------------------------------------------------------ */

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const round = (value, digits = 6) => Number(Number(value).toFixed(digits));

function cleanSpaces(value) {
  return String(value ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t\f\v]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function decodeEntities(value) {
  return value
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)));
}

function cleanHtml(value, { keepBreaks = false, maxLength = 2600 } = {}) {
  if (value == null) return '';
  let text = String(value);
  text = text.replace(/<\s*(script|style)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, ' ');
  text = text.replace(/<\s*br\s*\/?\s*>/gi, keepBreaks ? '\n' : ' ');
  text = text.replace(/<\s*\/\s*(p|div|li|tr|h[1-6])\s*>/gi, keepBreaks ? '\n' : ' ');
  text = text.replace(/<[^>]*>/g, ' ');
  text = decodeEntities(text);
  text = keepBreaks ? cleanSpaces(text) : cleanSpaces(text).replace(/\n+/g, ' ');
  if (text.length > maxLength) text = `${text.slice(0, maxLength - 1).trimEnd()}…`;
  return text;
}

function cleanUrl(value) {
  if (!value) return '';
  let text = cleanHtml(value, { maxLength: 800 }).trim();
  if (text.startsWith('//')) text = `https:${text}`;
  if (text.startsWith('http://')) text = `https://${text.slice(7)}`;
  try {
    const url = new URL(text);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return '';
    return url.toString();
  } catch {
    return '';
  }
}

function uniq(values) {
  return [...new Set(values.filter((item) => item != null && item !== ''))];
}

function uniqueBy(items, keyFn) {
  const seen = new Set();
  return items.filter((item) => {
    const key = keyFn(item);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function firstText(...values) {
  for (const value of values) {
    const text = cleanSpaces(value);
    if (text) return text;
  }
  return '';
}

/* ------------------------------------------------------------------ */
/* In-memory cache                                                     */
/* ------------------------------------------------------------------ */

const cache = new Map();
function getCached(key) {
  const entry = cache.get(key);
  if (!entry) return null;
  if (entry.expires < Date.now()) {
    cache.delete(key);
    return null;
  }
  return entry.value;
}
// Area results are cached under a rounded bbox key. Only reuse one when its
// stored bbox fully covers the new request, so a larger view never gets a
// smaller view's site list.
function getCachedArea(key, bbox) {
  const entry = cache.get(key);
  if (!entry || !entry.bbox) return null;
  if (entry.expires < Date.now()) {
    cache.delete(key);
    return null;
  }
  const stored = entry.bbox;
  const pad = 1e-6;
  if (
    bbox.w >= stored.w - pad &&
    bbox.e <= stored.e + pad &&
    bbox.s >= stored.s - pad &&
    bbox.n <= stored.n + pad
  ) {
    return entry.value;
  }
  return null;
}
function setCached(key, value, ttlMs, bbox) {
  cache.delete(key);
  cache.set(key, { value, expires: Date.now() + ttlMs, bbox });
  if (cache.size > 240) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
}

// A price of zero ("$0", "$0.00") still means free. Only a positive amount
// counts as a fee.
function hasPositiveDollar(text) {
  const matches = String(text || '').matchAll(/\$\s*(\d[\d,]*(?:\.\d+)?)/g);
  for (const match of matches) {
    if (Number(match[1].replace(/,/g, '')) > 0) return true;
  }
  return false;
}

async function fetchJson(url, options = {}, timeoutMs = 28000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    if (data && data.error) {
      throw new Error(data.error.message || 'The data service returned an error.');
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}

/* ------------------------------------------------------------------ */
/* OpenStreetMap (Overpass)                                            */
/* ------------------------------------------------------------------ */

let preferredOverpass = 0;

async function queryOverpass(query) {
  const order = [
    OVERPASS_ENDPOINTS[preferredOverpass],
    ...OVERPASS_ENDPOINTS.filter((_, index) => index !== preferredOverpass),
  ];
  let lastError = null;
  for (const endpoint of order) {
    try {
      const data = await fetchJson(
        endpoint,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            Accept: 'application/json',
            'User-Agent': USER_AGENT,
          },
          body: new URLSearchParams({ data: query }).toString(),
        },
        28000,
      );
      if (!data || !Array.isArray(data.elements)) {
        throw new Error('Overpass returned an unexpected response.');
      }
      preferredOverpass = OVERPASS_ENDPOINTS.indexOf(endpoint);
      return data;
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError || new Error('Overpass mirrors are unavailable.');
}

const PRIVATE_NAME_RE =
  /\b(koa|kampgrounds of america|jellystone|thousand trails|encore resorts?|rv resort|rv park|trailer park|private campground|private camp|hunting club|casino|resort|lodges?|bed and breakfast|b&b|bsa|boy scouts?|girl scouts?|scout camp|ymca|lds church|latter[- ]day saints|church camp|bible camp|retreat center|country club|golf club|outfitters?|hideaway|glamp(?:ing)?|yurts?|tipis?|teepees?|trading post|\bllc\b|motel|hotel|hostel)\b/i;
const PRIVATE_OPERATOR_RE =
  /\b(koa|jellystone|thousand trails|encore|private|lds church|church of jesus christ|latter[- ]day saints|ymca|boy scouts|girl scouts|scouts|ranch|resort|casino|hunting club|rv park|mobile home|outfitters?|glamp(?:ing)?|yurts?|tipis?|teepees?|\bllc\b)\b/i;
const BLM_RE = /\b(bureau of land management|blm)\b/i;
const USFS_RE = /\b(usda forest service|united states forest service|us forest service|forest service|usfs)\b/i;
const OTHER_FEDERAL_RE =
  /\b(national park service|nps|national monument|national recreation area|national preserve|fish and wildlife service|usfws|bureau of reclamation|army corps of engineers|tennessee valley authority)\b/i;
const STATE_RE =
  /\b(state park|state parks|state forest|state lands?|state trust|state recreation|parks and wildlife|department of natural resources|dnr|division of parks|state of [a-z]+|state historic|state conservancy|state wildlife)\b/i;
const LOCAL_RE =
  /\b(county|city of|municipal|town of|city and county|open space|regional park|regional parks|water district|utility district|port authority)\b/i;

const BLOCKED_ACCESS = new Set([
  'private',
  'no',
  'customers',
  'permit',
  'agricultural',
  'forestry',
  'delivery',
  'military',
]);

function landFromOsm(tags) {
  const operator = cleanSpaces(tags.operator || tags['operator:en'] || '');
  const name = cleanSpaces(tags.name || '');
  const operatorHay = [operator, tags['operator:type'], tags.network].filter(Boolean).join(' ');
  const hay = [operatorHay, name, tags.description, tags.website].filter(Boolean).join(' ');

  if (BLM_RE.test(operatorHay) || BLM_RE.test(name)) {
    return { landType: 'blm', landLabel: 'BLM public land', agency: operator || 'Bureau of Land Management (BLM)' };
  }
  if (USFS_RE.test(operatorHay) || /\bnational forest\b|\busfs\b/i.test(name)) {
    return {
      landType: 'national_forest',
      landLabel: 'National Forest',
      agency: operator || 'USDA Forest Service (USFS)',
    };
  }
  if (OTHER_FEDERAL_RE.test(operatorHay) || OTHER_FEDERAL_RE.test(hay)) {
    const agency = operator || (/(national park service|\bnps\b)/i.test(hay) ? 'National Park Service' : 'U.S. federal agency');
    return { landType: 'other_public', landLabel: 'Other federal public land', agency };
  }
  if (LOCAL_RE.test(operatorHay)) {
    return { landType: 'other_public', landLabel: 'Local public land', agency: operator || 'Local public agency' };
  }
  if (STATE_RE.test(operatorHay) || STATE_RE.test(name)) {
    return { landType: 'other_public', landLabel: 'State public land', agency: operator || 'State agency' };
  }
  return { landType: 'unknown', landLabel: 'Land manager not listed', agency: operator || 'Not listed in source' };
}

function campTypeFromTags(tags, name, description) {
  const siteTag = String(tags.camp_site || '').toLowerCase();
  const text = `${name} ${description}`.toLowerCase();
  if (
    siteTag === 'dispersed' ||
    tags.camping === 'dispersed' ||
    /dispersed|boondock|free camping|free campsite/.test(text)
  ) {
    return 'dispersed';
  }
  if (
    tags.backcountry === 'yes' ||
    tags.informal === 'yes' ||
    ['primitive', 'basic', 'semi_primitive', 'semi-primitive'].includes(siteTag)
  ) {
    return 'primitive';
  }
  if (
    ['standard', 'developed', 'serviced', 'group', 'caravan', 'campground'].includes(siteTag) ||
    /campground|campgrounds|\bcg\b/.test(text)
  ) {
    return 'campground';
  }
  return 'other';
}

const CAMP_LABELS = {
  dispersed: 'Dispersed camping',
  primitive: 'Primitive / basic camping',
  campground: 'Campground / group site',
  other: 'Camp type not listed',
};
const LAND_LABELS = {
  blm: 'BLM public land',
  national_forest: 'National Forest',
  other_public: 'Other public land',
  unknown: 'Land manager not listed',
};

function osmAmenities(tags) {
  const out = [];
  const yesNo = (key, yesLabel, noLabel) => {
    const value = String(tags[key] || '').toLowerCase();
    if (value === 'yes' || value === 'true' || value === '1') out.push(yesLabel);
    else if (value === 'no' || value === 'false' || value === '0') out.push(noLabel);
  };
  yesNo('toilets', 'Toilets', 'No toilets listed');
  yesNo('drinking_water', 'Drinking water', 'No drinking water listed');
  yesNo('picnic_table', 'Picnic tables', 'No picnic tables listed');
  yesNo('fire_pit', 'Fire rings / fire pits', 'No fire rings listed');
  yesNo('trash', 'Trash cans', 'No trash cans listed');
  yesNo('shower', 'Showers', 'No showers listed');
  yesNo('showers', 'Showers', 'No showers listed');
  yesNo('power_supply', 'Electric hookups', 'No electric hookups listed');
  if (tags.wheelchair === 'yes') out.push('Wheelchair accessible');
  if (tags.wheelchair === 'limited') out.push('Limited wheelchair access');
  if (tags.dogs === 'leashed') out.push('Dogs allowed on leash');
  else if (tags.dogs === 'yes') out.push('Dogs allowed (check local rules)');
  else if (tags.dogs === 'no') out.push('No dogs');
  if (tags.maxstay) out.push(`Stay limit: ${cleanSpaces(tags.maxstay)}`);
  if (tags.opening_hours) out.push(`Hours: ${cleanSpaces(tags.opening_hours)}`);
  if (tags.seasonal === 'yes') out.push('Seasonal (check dates)');
  if (tags.reservation === 'recommended') out.push('Reservation recommended');
  return uniq(out);
}

function osmAccessNotes(tags) {
  const notes = [];
  if (tags['4wd_only'] === 'yes') notes.push('4WD required (per OpenStreetMap).');
  if (tags.high_clearance === 'yes') notes.push('High-clearance vehicle recommended (per OpenStreetMap).');
  if (tags.motor_vehicle === 'no') notes.push('No motor vehicles (per OpenStreetMap).');
  if (tags.access === 'permissive') notes.push('Access is permissive, not guaranteed (per OpenStreetMap).');
  if (tags.motor_vehicle === 'private') notes.push('Motor vehicle access is private (per OpenStreetMap).');
  if (tags.surface) notes.push(`Road surface: ${cleanSpaces(tags.surface)} (per OpenStreetMap).`);
  if (tags.tracktype) notes.push(`Track type: ${cleanSpaces(tags.tracktype)} (per OpenStreetMap).`);
  if (tags.smoothness) notes.push(`Road smoothness: ${cleanSpaces(tags.smoothness)} (per OpenStreetMap).`);
  if (tags['access:description']) notes.push(cleanSpaces(tags['access:description']));
  return uniq(notes);
}

function mapOsmElement(element, fetchedAt) {
  if (!element || typeof element !== 'object' || !element.tags || typeof element.tags !== 'object') {
    return null;
  }
  const tags = element.tags;
  const lat = round(Number(element.lat ?? element.center?.lat));
  const lon = round(Number(element.lon ?? element.center?.lon));
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
    return null;
  }

  const access = String(tags.access || '').toLowerCase();
  const fee = String(tags.fee || '').toLowerCase();
  if (BLOCKED_ACCESS.has(access)) return null;
  if (fee === 'yes') return null;
  if (['required', 'only'].includes(String(tags.reservation || '').toLowerCase())) return null;
  if (String(tags.booking || '').toLowerCase() === 'required') return null;

  const rawName = cleanSpaces(tags.name || '');
  const rawDescription = cleanHtml(firstText(tags.description, tags['description:en']), { maxLength: 1800 });
  const description = cleanHtml(tags.description, { maxLength: 1800 });
  if (PRIVATE_NAME_RE.test(rawName)) return null;
  if (tags.operator && PRIVATE_OPERATOR_RE.test(tags.operator)) return null;

  // Numbered pitches and unnamed backcountry nodes do not give a person enough
  // information to choose a campsite, so only keep named places from OSM.
  const numericName = /^[\d\s#.,/–-]+$/.test(rawName);
  if (!rawName || numericName) return null;
  // Generic labels such as "Dispersed Site 3" are numbered pitches without a
  // name or any details, so they are no help when choosing where to camp.
  if (/^(?:dispersed\s+)?(?:camp(?:ing)?\s+)?sites?\s*#?\d+$/i.test(rawName)) return null;

  const campType = campTypeFromTags(tags, rawName, rawDescription);
  // Developed campgrounds with no fee tag in OSM are often private or paid.
  // Keep them only when OSM explicitly says there is no fee; free public
  // campgrounds also come from the USFS and BLM layers.
  if (campType === 'campground' && fee !== 'no') return null;
  // Group sites without a free tag are usually reservable or paid. Skip them.
  if (campType !== 'dispersed' && fee !== 'no' && /\bgroup\s+(sites?|camps?|campsites?|areas?|campgrounds?)\b/i.test(rawName)) {
    return null;
  }
  const name = rawName;
  const land = landFromOsm(tags);
  const feeStatus = fee === 'no' ? 'free' : 'not_listed';
  const website = cleanUrl(tags.website || tags['contact:website']);
  const recordId = `${element.type}/${element.id}`;

  return {
    id: `osm-${element.type}-${element.id}`,
    name,
    lat,
    lng: lon,
    landType: land.landType,
    landLabel: land.landLabel || LAND_LABELS[land.landType],
    agency: land.agency,
    campType,
    campLabel: CAMP_LABELS[campType],
    feeStatus,
    feeText: fee === 'no' ? 'No fee (per OpenStreetMap)' : 'Fee not listed in source',
    description,
    accessNotes: osmAccessNotes(tags),
    amenities: osmAmenities(tags),
    restrictions: [],
    officialUrl: '',
    websiteUrl: website,
    sources: [
      {
        id: 'osm',
        name: 'OpenStreetMap',
        recordId,
        url: `https://www.openstreetmap.org/${recordId}`,
        datasetUrl: 'https://www.openstreetmap.org/',
      },
    ],
    fetchedAt,
    _normName: normalizeName(rawName),
    _exactName: Boolean(rawName && !numericName),
  };
}

async function fetchOsm(bbox, fetchedAt) {
  const { w, s, e, n } = bbox;
  const query = `[out:json][timeout:30];nwr["tourism"="camp_site"](${s.toFixed(5)},${w.toFixed(5)},${n.toFixed(5)},${e.toFixed(5)});out center tags;`;
  const data = await queryOverpass(query);
  const raw = data.elements;
  const sites = [];
  for (const element of raw) {
    const site = mapOsmElement(element, fetchedAt);
    if (!site) continue;
    if (site.lng < w - 0.05 || site.lng > e + 0.05 || site.lat < s - 0.05 || site.lat > n + 0.05) continue;
    sites.push(site);
  }
  return { rawCount: raw.length, sites };
}

/* ------------------------------------------------------------------ */
/* USDA Forest Service (ArcGIS REST)                                   */
/* ------------------------------------------------------------------ */

const USFS_FIELDS = [
  'site_name',
  'public_site_name',
  'site_type',
  'managing_org',
  'fee_charged',
  'fee_type',
  'fee_description',
  'usda_portal_url',
  'rec1stop_url',
  'site_id',
  'recarea_description',
  'restrictions',
  'directions',
  'important_info',
  'water_availability',
  'restroom_availability',
  'operational_hours',
  'open_season',
  'season_description',
  'pack_in_out',
  'total_capacity',
  'max_nbr_people',
].join(',');

const USFS_WHERE =
  "UPPER(site_type) IN ('CAMPGROUND','CAMPING AREA','GROUP CAMPGROUND','HORSE CAMP')";

function usfsCampType(siteType, name, description) {
  const type = String(siteType || '').toUpperCase();
  const nameText = String(name || '').toLowerCase();
  const text = `${name} ${description}`.toLowerCase();
  // The name decides first. A campground page that mentions nearby dispersed
  // camping is still a campground, and a "Dispersed Camping Area" named as a
  // camping area is dispersed camping.
  if (/\bdispersed\b/.test(nameText)) return 'dispersed';
  if (/campground/.test(nameText)) return 'campground';
  if (/dispersed/.test(text)) return 'dispersed';
  if (type === 'CAMPING AREA') return 'primitive';
  return 'campground';
}

function feeDisplayText(rawText, freeText, fallback) {
  if (!freeText) return fallback;
  const explicitFeePhrase =
    /\b(no\s+fees?|fee[- ]free|no\s+cost|no\s+charge|free\s+of\s+charge|free\s+camping|free\s+fee|no\s+fee\s+(?:is\s+)?(?:required|charged))\b/i.test(
      rawText,
    );
  return explicitFeePhrase || rawText.length <= 40 ? rawText : fallback;
}

function cleanOptional(value) {
  const text = cleanHtml(value, { maxLength: 600 });
  if (!text) return '';
  if (/^(n\/?a|none|null|unknown|not available)\.?$/i.test(text)) return '';
  return text;
}

async function arcgisQuery(url, params, timeoutMs = 25000) {
  const target = new URL(url);
  for (const [key, value] of Object.entries(params)) target.searchParams.set(key, value);
  const data = await fetchJson(target, { headers: { Accept: 'application/json', 'User-Agent': USER_AGENT } }, timeoutMs);
  if (!data || !Array.isArray(data.features)) throw new Error('ArcGIS returned an unexpected response.');
  return data.features;
}

async function fetchUsfs(bbox, fetchedAt) {
  const { w, s, e, n } = bbox;
  const features = await arcgisQuery(USFS_URL, {
    where: USFS_WHERE,
    geometry: `${w},${s},${e},${n}`,
    geometryType: 'esriGeometryEnvelope',
    inSR: '4326',
    spatialRel: 'esriSpatialRelIntersects',
    outFields: USFS_FIELDS,
    returnGeometry: 'true',
    outSR: '4326',
    resultRecordCount: '2000',
    f: 'geojson',
  });

  const sites = [];
  for (const feature of features) {
    const props = feature?.properties || {};
    const coords = feature?.geometry?.coordinates;
    if (!Array.isArray(coords) || coords.length < 2) continue;
    const lng = round(Number(coords[0]));
    const lat = round(Number(coords[1]));
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    if (lng < w - 0.05 || lng > e + 0.05 || lat < s - 0.05 || lat > n + 0.05) continue;

    const feeTextRaw = cleanHtml(props.fee_description, { maxLength: 800 });
    const hasDollar = hasPositiveDollar(feeTextRaw);
    const freeText =
      /(no\s+fees?\b|no\s+fee\b|\bfree\b)/i.test(feeTextRaw) && !hasDollar;
    const feeFlag = String(props.fee_charged ?? '').trim().toUpperCase();
    const feeNo = ['N', 'NO', 'FALSE', '0'].includes(feeFlag);
    if (!(freeText || feeNo) || hasDollar) continue;

    const rawName = cleanHtml(props.site_name || props.public_site_name, { maxLength: 180 });
    if (!rawName) continue;
    const description = cleanHtml(props.recarea_description, { maxLength: 2200 });
    const campType = usfsCampType(props.site_type, rawName, description);
    const directions = cleanHtml(props.directions, { keepBreaks: true, maxLength: 1400 });
    const restrictions = cleanHtml(props.restrictions, { keepBreaks: true, maxLength: 1000 });
    const important = cleanHtml(props.important_info, { keepBreaks: true, maxLength: 1000 });
    const packInOut = cleanHtml(props.pack_in_out, { maxLength: 300 });

    const accessNotes = [];
    if (directions) accessNotes.push(`Directions from USFS: ${directions}`);
    if (important) accessNotes.push(`Important info from USFS: ${important}`);
    if (props.open_season) accessNotes.push(`Open season: ${cleanHtml(props.open_season, { maxLength: 300 })}`);
    if (props.season_description) accessNotes.push(`Season: ${cleanHtml(props.season_description, { maxLength: 400 })}`);

    const amenities = [];
    const water = cleanOptional(props.water_availability);
    if (water) amenities.push(`Water (USFS): ${water}`);
    const restroom = cleanOptional(props.restroom_availability);
    if (restroom) amenities.push(`Restrooms (USFS): ${restroom}`);
    const hours = cleanOptional(props.operational_hours);
    if (hours) amenities.push(`Hours (USFS): ${hours}`);
    const capacity = cleanHtml(props.total_capacity, { maxLength: 80 });
    if (capacity && capacity !== '0') amenities.push(`Total capacity (USFS): ${capacity}`);
    const maxPeople = cleanHtml(props.max_nbr_people, { maxLength: 80 });
    if (maxPeople && maxPeople !== '0') amenities.push(`Max people (USFS): ${maxPeople}`);
    const packValue = packInOut.toLowerCase();
    if (['y', 'yes', 'true'].includes(packValue)) {
      amenities.push('Pack in / pack out required (USFS)');
    } else if (packInOut && !['n', 'no', 'false'].includes(packValue)) {
      amenities.push(packInOut);
    }

    const officialUrl = cleanUrl(props.usda_portal_url || props.rec1stop_url);
    const recordId = cleanSpaces(props.site_id || feature.id || '');

    sites.push({
      id: `usfs-${recordId || `${lat.toFixed(5)},${lng.toFixed(5)}`}`,
      name: rawName,
      lat,
      lng,
      landType: 'national_forest',
      landLabel: LAND_LABELS.national_forest,
      agency: 'USDA Forest Service (USFS)',
      campType,
      campLabel: CAMP_LABELS[campType],
      feeStatus: 'free',
      feeText: feeDisplayText(feeTextRaw, freeText, 'No fee listed (per USFS fee flag)'),
      description,
      accessNotes: uniq(accessNotes),
      amenities: uniq(amenities),
      restrictions: restrictions ? [restrictions] : [],
      officialUrl,
      websiteUrl: '',
      sources: [
        {
          id: 'usfs',
          name: 'USDA Forest Service',
          recordId,
          url: USFS_DATASET_URL,
          datasetUrl: USFS_DATASET_URL,
        },
      ],
      fetchedAt,
      _normName: normalizeName(rawName),
      _exactName: true,
    });
  }
  return { rawCount: features.length, sites };
}

/* ------------------------------------------------------------------ */
/* Bureau of Land Management (ArcGIS REST)                             */
/* ------------------------------------------------------------------ */

const BLM_FIELDS = [
  'FacilityName',
  'FacilityDescription',
  'FacilityTypeDescription',
  'FacilityUseFeeDescription',
  'FacilityDirections',
  'FacilityReservationURL',
  'StayLimit',
  'Reservable',
  'Enabled',
  'State',
  'BLMFacURL',
  'Keywords',
].join(',');

function blmCampType(facilityType, name, description) {
  const nameText = String(name || '').toLowerCase();
  const text = `${name} ${description}`.toLowerCase();
  if (/\bdispersed\b/.test(nameText)) return 'dispersed';
  if (/campground/.test(nameText)) return 'campground';
  if (/dispersed/.test(text)) return 'dispersed';
  if (/primitive|undeveloped/.test(text)) return 'primitive';
  return 'campground';
}

async function fetchBlm(bbox, fetchedAt) {
  const { w, s, e, n } = bbox;
  const features = await arcgisQuery(BLM_URL, {
    where: '1=1',
    geometry: `${w},${s},${e},${n}`,
    geometryType: 'esriGeometryEnvelope',
    inSR: '4326',
    spatialRel: 'esriSpatialRelIntersects',
    outFields: BLM_FIELDS,
    returnGeometry: 'true',
    outSR: '4326',
    resultRecordCount: '2000',
    f: 'geojson',
  });

  const sites = [];
  for (const feature of features) {
    const props = feature?.properties || {};
    const enabled = props.Enabled;
    if (enabled === 0 || enabled === false || String(enabled).toLowerCase() === 'no') continue;
    const coords = feature?.geometry?.coordinates;
    if (!Array.isArray(coords) || coords.length < 2) continue;
    const lng = round(Number(coords[0]));
    const lat = round(Number(coords[1]));
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    if (lng < w - 0.05 || lng > e + 0.05 || lat < s - 0.05 || lat > n + 0.05) continue;

    const rawName = cleanHtml(props.FacilityName, { maxLength: 180 });
    if (!rawName) continue;
    const feeTextRaw = cleanHtml(props.FacilityUseFeeDescription, { maxLength: 1000 });
    const hasDollar = hasPositiveDollar(feeTextRaw);
    const freeText = /(no\s+fees?\b|no\s+fee\b|\bfree\b)/i.test(feeTextRaw) && !hasDollar;
    // BLM writes "None" or "N/A" in the use-fee field for a site with no fee.
    const feeNone = /^(none|n\/?a|no fee)$/i.test(feeTextRaw) && !hasDollar;
    const looksPaid =
      hasDollar ||
      (/\b(fee|fees|rate|rates|permit)\b/i.test(feeTextRaw) && !freeText && !feeNone) ||
      /\bper night\b/i.test(feeTextRaw);
    if (looksPaid) continue;
    if (feeTextRaw && !freeText && !feeNone) {
      // Unknown non-empty fee text that does not clearly say "free" or "no fee".
      continue;
    }
    if (!freeText && /\bgroup\s+(sites?|camps?|campsites?|areas?|campgrounds?)\b/i.test(rawName)) continue;

    const description = cleanHtml(props.FacilityDescription, { maxLength: 2200 });
    const campType = blmCampType(props.FacilityTypeDescription, rawName, description);
    const directions = cleanHtml(props.FacilityDirections, { keepBreaks: true, maxLength: 1400 });

    const accessNotes = [];
    if (directions) accessNotes.push(`Directions from BLM: ${directions}`);

    const amenities = [];
    const stayLimit = cleanOptional(props.StayLimit);
    if (stayLimit) amenities.push(`Stay limit: ${stayLimit}`);
    const reservable = String(props.Reservable ?? '').trim();
    if (/^(yes|true|1|y)$/i.test(reservable)) amenities.push('Reservable (per BLM)');
    else if (/^(no|false|0|n)$/i.test(reservable)) amenities.push('Not reservable (per BLM)');
    if (props.State) amenities.push(`State: ${cleanHtml(props.State, { maxLength: 60 })}`);

    const officialUrl = cleanUrl(props.BLMFacURL || props.FacilityReservationURL);
    const recordId = cleanSpaces(feature.id || `${lat.toFixed(5)},${lng.toFixed(5)}`);

    sites.push({
      id: `blm-${recordId}`,
      name: rawName,
      lat,
      lng,
      landType: 'blm',
      landLabel: LAND_LABELS.blm,
      agency: 'Bureau of Land Management (BLM)',
      campType,
      campLabel: CAMP_LABELS[campType],
      feeStatus: freeText || feeNone ? 'free' : 'not_listed',
      feeText: feeNone ? 'No fee (per BLM)' : feeDisplayText(feeTextRaw, freeText, 'Fee not listed in source'),
      description,
      accessNotes: uniq(accessNotes),
      amenities: uniq(amenities),
      restrictions: [],
      officialUrl,
      websiteUrl: '',
      sources: [
        {
          id: 'blm',
          name: 'Bureau of Land Management',
          recordId,
          url: BLM_DATASET_URL,
          datasetUrl: BLM_DATASET_URL,
        },
      ],
      fetchedAt,
      _normName: normalizeName(rawName),
      _exactName: true,
    });
  }
  return { rawCount: features.length, sites };
}

// BLM recreation point layers for campsites. FET_SUBTYPE names the fee state,
// so only "No Fee" rows are kept. Layer 3 is developed campsites and layer 4
// is primitive campsites; both use the same schema.
async function fetchBlmCampsites(bbox, fetchedAt) {
  const { w, s, e, n } = bbox;
  const layers = [
    { id: 3, primitive: false },
    { id: 4, primitive: true },
  ];
  let rawCount = 0;
  const sites = [];
  for (const layer of layers) {
    let features;
    try {
      features = await arcgisQuery(`${BLM_CAMPSITE_URL}/${layer.id}/query`, {
        where: "FET_SUBTYPE LIKE '%No Fee%'",
        geometry: `${w},${s},${e},${n}`,
        geometryType: 'esriGeometryEnvelope',
        inSR: '4326',
        spatialRel: 'esriSpatialRelIntersects',
        outFields: 'OBJECTID,FET_NAME,FET_SUBTYPE,ADMIN_ST,DESCRIPTION,WEB_LINK,LAT,LONG',
        returnGeometry: 'true',
        outSR: '4326',
        resultRecordCount: '2000',
        f: 'json',
      });
    } catch (error) {
      console.warn(`[freecamp] BLM campsite layer ${layer.id} failed:`, error?.message || error);
      continue;
    }
    rawCount += features.length;
    for (const feature of features) {
      const props = feature?.attributes || {};
      const geom = feature?.geometry || {};
      const lat = round(Number(geom.y ?? props.LAT));
      const lng = round(Number(geom.x ?? props.LONG));
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
      if (lng < w - 0.05 || lng > e + 0.05 || lat < s - 0.05 || lat > n + 0.05) continue;

      const rawName = cleanHtml(props.FET_NAME, { maxLength: 180 });
      if (!rawName) continue;
      const subtype = cleanSpaces(props.FET_SUBTYPE);
      const description = cleanHtml(props.DESCRIPTION, { maxLength: 2200 });
      const campType = /\bdispersed\b|\b14[- ]day\b/i.test(rawName)
        ? 'dispersed'
        : layer.primitive
          ? 'primitive'
          : 'campground';
      const recordId = cleanSpaces(props.OBJECTID || `${lat.toFixed(5)},${lng.toFixed(5)}`);
      const sourceUrl = `${BLM_CAMPSITE_URL}/${layer.id}`;
      sites.push({
        id: `blm-site-${layer.id}-${recordId}`,
        name: rawName,
        lat,
        lng,
        landType: 'blm',
        landLabel: LAND_LABELS.blm,
        agency: 'Bureau of Land Management (BLM)',
        campType,
        campLabel: CAMP_LABELS[campType],
        feeStatus: 'free',
        feeText: 'No fee (per BLM campsite inventory)',
        description,
        accessNotes: [],
        amenities: subtype ? [`BLM site type: ${subtype}`] : [],
        restrictions: [],
        officialUrl: cleanUrl(props.WEB_LINK),
        websiteUrl: '',
        sources: [
          {
            id: 'blm',
            name: 'Bureau of Land Management',
            recordId: `site-${layer.id}-${recordId}`,
            url: sourceUrl,
            datasetUrl: BLM_DATASET_URL,
          },
        ],
        fetchedAt,
        _normName: normalizeName(rawName),
        _exactName: true,
      });
    }
  }
  return { rawCount, sites };
}

/* ------------------------------------------------------------------ */
/* USDA Forest Service camping opportunities                           */
/* ------------------------------------------------------------------ */

const USFS_DISPERSED_FIELDS = [
  'recareaname',
  'recareadescription',
  'feedescription',
  'operational_hours',
  'restrictions',
  'reservation_info',
  'forestname',
  'recareaurl',
  'recareaid',
  'latitude',
  'longitude',
  'markeractivity',
].join(',');

const USFS_CAMP_ACTIVITIES =
  "'Dispersed Camping','Campground Camping','Group Camping','Horse Camping','OHV Camping','RV Camping'";

async function fetchUsfsDispersed(bbox, fetchedAt) {
  const { w, s, e, n } = bbox;
  const features = await arcgisQuery(USFS_DISPERSED_URL, {
    where: `markeractivity IN (${USFS_CAMP_ACTIVITIES})`,
    geometry: `${w},${s},${e},${n}`,
    geometryType: 'esriGeometryEnvelope',
    inSR: '4326',
    spatialRel: 'esriSpatialRelIntersects',
    outFields: USFS_DISPERSED_FIELDS,
    returnGeometry: 'false',
    resultRecordCount: '2000',
    f: 'json',
  });

  const sites = [];
  for (const feature of features) {
    const props = feature?.attributes || {};
    const lat = round(Number(props.latitude));
    const lng = round(Number(props.longitude));
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    if (lng < w - 0.05 || lng > e + 0.05 || lat < s - 0.05 || lat > n + 0.05) continue;

    const rawName = cleanHtml(props.recareaname, { maxLength: 180 });
    if (!rawName) continue;
    const activity = cleanSpaces(props.markeractivity || 'Dispersed Camping');
    const isDispersed = activity === 'Dispersed Camping';
    const hours = cleanOptional(props.operational_hours);
    const description = cleanHtml(props.recareadescription, { maxLength: 2200 });
    const combinedText = `${rawName} ${hours} ${description}`;
    // Some entries are day-use picnic areas that carry a dispersed camping icon.
    if (/\bday[- ]use only\b|\bno overnight (camping|parking)\b/i.test(combinedText)) continue;

    const feeRaw = cleanHtml(props.feedescription, { maxLength: 800 });
    const hasDollar = hasPositiveDollar(feeRaw);
    const freeText = /(no\s+fees?\b|no\s+cost\b|\bfree\b)/i.test(feeRaw) && !hasDollar;
    const looksPaid = hasDollar || (/\b(fee|fees|rate|rates|permit)\b/i.test(feeRaw) && !freeText) || /\bper night\b/i.test(feeRaw);
    if (looksPaid) continue;
    // Dispersed camping areas without fee text stay usable, as before. Paid
    // campground activities need a record that says free or no fee.
    if (!isDispersed && !freeText) continue;

    const campType = isDispersed ? 'dispersed' : /campground/i.test(rawName) ? 'campground' : 'primitive';
    const accessNotes = [];
    if (hours) accessNotes.push(`Hours: ${hours}`);
    const forest = cleanHtml(props.forestname, { maxLength: 120 });
    if (forest) accessNotes.push(`National Forest: ${forest}`);
    const reservation = cleanHtml(props.reservation_info, { maxLength: 300 });
    if (reservation) accessNotes.push(`Reservations: ${reservation}`);
    const restrictions = cleanHtml(props.restrictions, { keepBreaks: true, maxLength: 1000 });

    const recordId = cleanSpaces(props.recareaid || `${lat.toFixed(5)},${lng.toFixed(5)}`);
    sites.push({
      id: isDispersed ? `usfs-dispersed-${recordId}` : `usfs-camp-${recordId}`,
      name: rawName,
      lat,
      lng,
      landType: 'national_forest',
      landLabel: LAND_LABELS.national_forest,
      agency: 'USDA Forest Service (USFS)',
      campType,
      campLabel: CAMP_LABELS[campType],
      feeStatus: freeText ? 'free' : 'not_listed',
      feeText: feeDisplayText(feeRaw, freeText, 'Fee not listed (USFS camping area)'),
      description,
      accessNotes: uniq(accessNotes),
      amenities: [],
      restrictions: restrictions ? [restrictions] : [],
      officialUrl: cleanUrl(props.recareaurl),
      websiteUrl: '',
      sources: [
        {
          id: 'usfs',
          name: 'USDA Forest Service',
          recordId: isDispersed ? `dispersed-${recordId}` : `camp-${recordId}`,
          url: USFS_DISPERSED_DATASET_URL,
          datasetUrl: USFS_DISPERSED_DATASET_URL,
        },
      ],
      fetchedAt,
      _normName: normalizeName(rawName),
      _exactName: true,
    });
  }
  return { rawCount: features.length, sites };
}

/* ------------------------------------------------------------------ */
/* Arizona statewide recreation sites (Arizona State Parks & Trails)  */
/* ------------------------------------------------------------------ */

function titleCaseWords(value) {
  return cleanSpaces(value)
    .toLowerCase()
    .replace(/\b([a-z])/g, (match) => match.toUpperCase())
    .replace(/\bOf\b/g, 'of')
    .replace(/\bAnd\b/g, 'and')
    .replace(/\bThe\b/g, 'the');
}

function azAgencyInfo(raw) {
  const value = cleanSpaces(raw).toUpperCase();
  if (value === 'FOREST SERVICE') {
    return { agency: 'USDA Forest Service (USFS)', landType: 'national_forest' };
  }
  if (value === 'BUREAU OF LAND MANAGEMENT') {
    return { agency: 'Bureau of Land Management (BLM)', landType: 'blm' };
  }
  if (value === 'NATIONAL PARK SERVICE') {
    return { agency: 'National Park Service (NPS)', landType: 'other_public' };
  }
  if (value === 'ARIZONA STATE PARKS & TRAILS') {
    return { agency: 'Arizona State Parks & Trails', landType: 'other_public' };
  }
  if (value === 'ARIZONA GAME & FISH DEPARTMENT') {
    return { agency: 'Arizona Game & Fish Department', landType: 'other_public' };
  }
  return { agency: titleCaseWords(value) || 'Arizona public land agency', landType: 'other_public' };
}

const AZ_CAMP_NAME_RE = /\b(campgrounds?|camp\s+areas?|campsites?|camping|dispersed|group\s+(?:sites?|camps?)|14[- ]day|recreation\s+(?:area|site))\b/i;
const AZ_CAMP_FACILITY_RE = /\b(campgrounds?|camp\s+areas?|campsites?|camping|dispersed|group\s+(?:sites?|camps?)|14[- ]day)\b/i;
const AZ_DAY_USE_RE = /\b(fairgrounds?|staging\s+area|boat\s+(?:launch|ramp)|spectator\s+area|day[- ]use|picnic|trailhead|park)\b/i;

function azRowIsCampsite(name, parkType) {
  const text = String(name || '');
  if (AZ_CAMP_FACILITY_RE.test(text)) return true;
  // "Recreation area" and "recreation site" count only when the row is not a
  // day-use place or a city/county park.
  if (AZ_CAMP_NAME_RE.test(text) && !AZ_DAY_USE_RE.test(text)) return true;
  return false;
}

async function fetchAzParks(bbox, fetchedAt) {
  const { w, s, e, n } = bbox;
  const features = await arcgisQuery(AZ_PARKS_URL, {
    where: "CAMPGROUND='Y' AND FEE='N'",
    geometry: `${w},${s},${e},${n}`,
    geometryType: 'esriGeometryEnvelope',
    inSR: '4326',
    spatialRel: 'esriSpatialRelIntersects',
    outFields: 'OBJECTID,PARKNAME,MANAGENCY,FEE,PARKTYPE,WEBSITE,CAMPGROUND,FACILITYJURISDICTION,LAT,LONG_,STREET,CITY,COUNTY,OHV',
    returnGeometry: 'false',
    resultRecordCount: '2000',
    f: 'json',
  });

  const sites = [];
  for (const feature of features) {
    const props = feature?.attributes || {};
    const lat = round(Number(props.LAT));
    const lng = round(Number(props.LONG_));
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    if (lng < w - 0.05 || lng > e + 0.05 || lat < s - 0.05 || lat > n + 0.05) continue;

    const rawName = cleanHtml(props.PARKNAME, { maxLength: 180 });
    if (!rawName) continue;
    // Park-level rows name a whole forest or region and have no single campsite.
    if (/^[A-Z0-9 .'-]+ NATIONAL FOREST$/.test(rawName)) continue;
    // This statewide layer also carries day-use places (boat launches,
    // staging areas, fairgrounds, city parks). Keep only rows that name a
    // place to camp, so a boat ramp is never offered as a campsite.
    if (!azRowIsCampsite(rawName, props.PARKTYPE)) continue;
    const { agency, landType } = azAgencyInfo(props.MANAGENCY);
    const parkType = cleanHtml(props.PARKTYPE, { maxLength: 80 });
    const comments = cleanHtml(props.COMMENTS, { maxLength: 1600 });
    const city = cleanHtml(props.CITY, { maxLength: 80 });
    const county = cleanHtml(props.COUNTY, { maxLength: 80 });
    const street = cleanHtml(props.STREET, { maxLength: 160 });

    const descriptionParts = [];
    if (comments) descriptionParts.push(comments);
    if (parkType) descriptionParts.push(`${parkType.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())} managed by ${agency}.`);
    const description = descriptionParts.join(' ');

    const accessNotes = [];
    const location = uniq([street, city, county ? `${titleCaseWords(county)} County` : '']);
    if (location.length) accessNotes.push(`Location: ${location.join(', ')}`);
    const amenities = [];
    if (String(props.OHV || '').trim().toUpperCase() === 'Y') {
      amenities.push('OHV use allowed at this site (per Arizona Parks & Trails)');
    }

    const recordId = cleanSpaces(props.OBJECTID || `${lat.toFixed(5)},${lng.toFixed(5)}`);
    const campType = /dispersed/i.test(`${rawName} ${comments}`) ? 'dispersed' : 'campground';
    sites.push({
      id: `az-${recordId}`,
      name: rawName,
      lat,
      lng,
      landType,
      landLabel: LAND_LABELS[landType],
      agency,
      campType,
      campLabel: CAMP_LABELS[campType],
      feeStatus: 'free',
      feeText: 'No fee (per Arizona Parks & Trails)',
      description,
      accessNotes: uniq(accessNotes),
      amenities: uniq(amenities),
      restrictions: [],
      officialUrl: cleanUrl(props.WEBSITE),
      websiteUrl: '',
      sources: [
        {
          id: 'az',
          name: 'Arizona State Parks & Trails',
          recordId,
          url: AZ_PARKS_DATASET_URL,
          datasetUrl: AZ_PARKS_DATASET_URL,
        },
      ],
      fetchedAt,
      _normName: normalizeName(rawName),
      _exactName: true,
    });
  }
  return { rawCount: features.length, sites };
}

/* ------------------------------------------------------------------ */
/* Recreation.gov federal campgrounds (free ones, bundled snapshot)    */
/* ------------------------------------------------------------------ */

let fedFreeRows = null;
function loadFedFreeRows() {
  if (fedFreeRows) return fedFreeRows;
  try {
    const parsed = JSON.parse(fs.readFileSync(FED_FREE_FILE, 'utf8'));
    fedFreeRows = Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.warn('[freecamp] Could not read bundled Recreation.gov data:', error?.message || error);
    fedFreeRows = [];
  }
  return fedFreeRows;
}

const FED_AGENCY_LABELS = {
  FS: 'USDA Forest Service (USFS)',
  BLM: 'Bureau of Land Management (BLM)',
  NPS: 'National Park Service (NPS)',
  USACE: 'US Army Corps of Engineers (USACE)',
  BOR: 'Bureau of Reclamation',
  FWS: 'US Fish and Wildlife Service (FWS)',
  NAVY: 'US Navy',
};

async function fetchFedFree(bbox, fetchedAt) {
  const rows = loadFedFreeRows();
  const { w, s, e, n } = bbox;
  const sites = [];
  for (const row of rows) {
    const lat = round(Number(row.lat));
    const lng = round(Number(row.lon));
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    if (lng < w - 0.05 || lng > e + 0.05 || lat < s - 0.05 || lat > n + 0.05) continue;
    const rawName = cleanHtml(row.name, { maxLength: 180 });
    if (!rawName) continue;

    const code = cleanSpaces(row.agency).toUpperCase();
    const agency = FED_AGENCY_LABELS[code] || titleCaseWords(code);
    const landType = code === 'FS' ? 'national_forest' : code === 'BLM' ? 'blm' : 'other_public';
    const recArea = cleanHtml(row.rec_area, { maxLength: 180 });
    const description = recArea ? `${agency} campground in ${recArea}.` : `${agency} campground.`;

    const accessNotes = [];
    const booking = String(row.booking || '').trim().toLowerCase();
    if (booking === 'first-come') accessNotes.push('First come, first served (per Recreation.gov data)');
    else if (booking === 'reservable') accessNotes.push('Reservable on Recreation.gov');
    else if (booking === 'partly') accessNotes.push('Partly reservable on Recreation.gov');

    const amenities = [];
    const totalSites = Number(row.total_sites);
    if (Number.isFinite(totalSites) && totalSites > 0) amenities.push(`Total sites: ${totalSites}`);
    const maxRv = cleanSpaces(row.max_rv_length_ft);
    if (maxRv) amenities.push(`Longest RV listed: ${maxRv} ft`);
    const yes = (value) => String(value || '').trim().toLowerCase() === 'true';
    if (yes(row.electric)) amenities.push('Electric hookups listed');
    if (yes(row.water)) amenities.push('Water listed');
    if (yes(row.sewer)) amenities.push('Sewer listed');
    if (yes(row.pets)) amenities.push('Pets listed (check current rules)');
    if (yes(row.campfires)) amenities.push('Campfires listed (check current fire bans)');

    const campType = /dispersed/i.test(rawName)
      ? 'dispersed'
      : /primitive|backcountry/i.test(rawName)
        ? 'primitive'
        : 'campground';
    const recordId = cleanSpaces(row.facility_id || `${lat.toFixed(5)},${lng.toFixed(5)}`);
    sites.push({
      id: `fed-${recordId}`,
      name: rawName,
      lat,
      lng,
      landType,
      landLabel: LAND_LABELS[landType],
      agency,
      campType,
      campLabel: CAMP_LABELS[campType],
      feeStatus: 'free',
      feeText: 'Confirmed free (Recreation.gov data)',
      description,
      accessNotes: uniq(accessNotes),
      amenities: uniq(amenities),
      restrictions: [],
      officialUrl: cleanUrl(row.nps_url || row.book_url),
      websiteUrl: '',
      sources: [
        {
          id: 'fed',
          name: 'Recreation.gov',
          recordId,
          url: FED_FREE_DATASET_URL,
          datasetUrl: FED_FREE_DATASET_URL,
        },
      ],
      fetchedAt,
      _normName: normalizeName(rawName),
      _exactName: true,
    });
  }
  return { rawCount: rows.length, sites };
}

/* ------------------------------------------------------------------ */
/* American Adventurer free campsites (bundled subset, ODbL)          */
/* ------------------------------------------------------------------ */

const AA_MANAGER_NAMES = {
  'NY DEC': 'New York State Department of Environmental Conservation',
  NGPC: 'Nebraska Game and Parks Commission',
  MDC: 'Missouri Department of Conservation',
  'Maine BPL': 'Maine Bureau of Parks and Lands',
  KDWP: 'Kansas Department of Wildlife and Parks',
  KDFWR: 'Kentucky Department of Fish and Wildlife Resources',
  SCDNR: 'South Carolina Department of Natural Resources',
  ADCNR: 'Alabama Department of Conservation and Natural Resources',
  WDNR: 'Wisconsin Department of Natural Resources',
  'MD DNR': 'Maryland Department of Natural Resources',
  'ND Game and Fish': 'North Dakota Game and Fish Department',
  'ND Game & Fish': 'North Dakota Game and Fish Department',
  'Wyoming Game & Fish Commission': 'Wyoming Game and Fish Commission',
  'St. Johns River WMD': 'St. Johns River Water Management District',
  'Southwest Florida WMD': 'Southwest Florida Water Management District',
  'Utah Trust Lands Administration': 'Utah School and Institutional Trust Lands Administration',
  ODFW: 'Oregon Department of Fish and Wildlife',
  TWRA: 'Tennessee Wildlife Resources Agency',
  'Washington DNR': 'Washington Department of Natural Resources',
};

let aaFreeRows = null;
function loadAaFreeRows() {
  if (aaFreeRows) return aaFreeRows;
  try {
    const parsed = JSON.parse(fs.readFileSync(AA_FREE_FILE, 'utf8'));
    aaFreeRows = Array.isArray(parsed?.camps) ? parsed.camps : [];
  } catch (error) {
    console.warn('[freecamp] Could not read bundled American Adventurer data:', error?.message || error);
    aaFreeRows = [];
  }
  return aaFreeRows;
}

function aaManagerInfo(raw) {
  const manager = cleanSpaces(raw);
  const text = manager.toLowerCase();
  if (!manager) {
    return { landType: 'unknown', landLabel: LAND_LABELS.unknown, agency: 'Not listed in source' };
  }
  if (/^usfs\b|forest service/.test(text)) {
    return { landType: 'national_forest', landLabel: LAND_LABELS.national_forest, agency: 'USDA Forest Service (USFS)' };
  }
  if (/^blm\b|bureau of land management/.test(text)) {
    return { landType: 'blm', landLabel: LAND_LABELS.blm, agency: 'Bureau of Land Management (BLM)' };
  }
  if (/national park service|^nps\b/.test(text)) {
    return { landType: 'other_public', landLabel: LAND_LABELS.other_public, agency: 'National Park Service (NPS)' };
  }
  if (/reclamation/.test(text)) {
    return { landType: 'other_public', landLabel: LAND_LABELS.other_public, agency: 'Bureau of Reclamation' };
  }
  if (/usace|army corps/.test(text)) {
    return { landType: 'other_public', landLabel: LAND_LABELS.other_public, agency: 'US Army Corps of Engineers (USACE)' };
  }
  if (/usfws|fish and wildlife service/.test(text)) {
    return { landType: 'other_public', landLabel: LAND_LABELS.other_public, agency: 'US Fish and Wildlife Service (USFWS)' };
  }
  if (text === 'federal') {
    return { landType: 'other_public', landLabel: LAND_LABELS.other_public, agency: 'U.S. federal agency' };
  }
  if (/municipal|^city of|^village of|^county\b|county conservation|power district|\bpud\b/.test(text)) {
    return { landType: 'other_public', landLabel: 'Local public land', agency: manager };
  }
  return {
    landType: 'other_public',
    landLabel: 'State public land',
    agency: AA_MANAGER_NAMES[manager] || manager,
  };
}

async function fetchAaFree(bbox, fetchedAt) {
  const rows = loadAaFreeRows();
  const { w, s, e, n } = bbox;
  const sites = [];
  for (const row of rows) {
    const lat = round(Number(row.la));
    const lng = round(Number(row.lo));
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    if (lng < w - 0.05 || lng > e + 0.05 || lat < s - 0.05 || lat > n + 0.05) continue;
    const rawName = cleanHtml(row.n, { maxLength: 180 });
    if (!rawName) continue;

    const manager = aaManagerInfo(row.m);
    const campType =
      row.d || /\bdispersed\b|\b14[- ]day\b/i.test(rawName)
        ? 'dispersed'
        : /\bcampground\b/i.test(rawName)
          ? 'campground'
          : 'primitive';
    const pageUrl = String(row.u || '');
    const slug = pageUrl.split('/').pop()?.replace(/\.html$/, '') || `${lat.toFixed(5)},${lng.toFixed(5)}`;
    const accessNotes = [];
    if (row.e) accessNotes.push(`No-fee record: ${cleanHtml(row.e, { maxLength: 220 })}`);
    sites.push({
      id: `aa-${slug}`,
      name: rawName,
      lat,
      lng,
      landType: manager.landType,
      landLabel: manager.landLabel,
      agency: manager.agency,
      campType,
      campLabel: CAMP_LABELS[campType],
      feeStatus: 'free',
      feeText: 'No fee (per American Adventurer)',
      description: '',
      accessNotes: uniq(accessNotes),
      amenities: [],
      restrictions: [],
      officialUrl: '',
      websiteUrl: '',
      sources: [
        {
          id: 'aa',
          name: 'American Adventurer (davelalande.com)',
          recordId: slug,
          url: pageUrl || AA_DATASET_URL,
          datasetUrl: AA_DATASET_URL,
        },
      ],
      fetchedAt,
      _normName: normalizeName(rawName),
      _exactName: true,
    });
  }
  return { rawCount: rows.length, sites };
}

/* ------------------------------------------------------------------ */
/* Merging                                                             */
/* ------------------------------------------------------------------ */

function normalizeName(name) {
  return String(name || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(
      /\b(the|and|of|at|free|dispersed|camping|campsite|campsites|campground|campgrounds|designated|recreation|area|site|sites|group|overnight|hiker|biker|hbo)\b/g,
      ' ',
    )
    .replace(/\s+/g, ' ')
    .trim();
}

function distanceMeters(a, b) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 6371000 * 2 * Math.asin(Math.sqrt(h));
}

function stripStayDays(name) {
  return String(name || '').replace(/\b14\s*day\b/g, ' ').replace(/\s+/g, ' ').trim();
}

// One-letter spelling differences ("Scaddan" vs "Scaddon") still name the same
// wash. Allow a single substitution, insertion or deletion.
function oneLetterApart(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  if (a.length === b.length) {
    let diff = 0;
    for (let i = 0; i < a.length; i += 1) if (a[i] !== b[i]) diff += 1;
    return diff === 1;
  }
  const longer = a.length > b.length ? a : b;
  const shorter = a.length > b.length ? b : a;
  let i = 0;
  let j = 0;
  let skipped = false;
  while (i < longer.length && j < shorter.length) {
    if (longer[i] === shorter[j]) {
      i += 1;
      j += 1;
    } else if (skipped) {
      return false;
    } else {
      skipped = true;
      i += 1;
    }
  }
  return true;
}

function namesMatch(a, b) {
  const left = a._normName;
  const right = b._normName;
  if (!left || !right) return false;
  if (left === right) return true;
  if (left.length >= 4 && right.length >= 4 && (left.includes(right) || right.includes(left))) return true;
  const leftBase = stripStayDays(left);
  const rightBase = stripStayDays(right);
  if (leftBase.length >= 8 && rightBase.length >= 8 && oneLetterApart(leftBase, rightBase)) return true;
  return false;
}

function mergeSitePair(base, incoming) {
  const baseFree = base.feeStatus === 'free';
  const incomingFree = incoming.feeStatus === 'free';
  const baseAllCaps = base.name === base.name.toUpperCase() && /[A-Z]{3}/.test(base.name);
  const incomingMixed = incoming.name !== incoming.name.toUpperCase();
  const name = baseAllCaps && incomingMixed ? incoming.name : base.name;
  return {
    ...base,
    name,
    _altNames: uniq([...(base._altNames || [base.name]), incoming.name]),
    campType:
      base.campType === 'dispersed' || incoming.campType === 'dispersed' ? 'dispersed' : base.campType,
    description: base.description || incoming.description,
    accessNotes: uniq([...base.accessNotes, ...incoming.accessNotes]),
    amenities: uniq([...base.amenities, ...incoming.amenities]),
    restrictions: uniq([...base.restrictions, ...incoming.restrictions]),
    officialUrl: base.officialUrl || incoming.officialUrl || '',
    websiteUrl: base.websiteUrl || incoming.websiteUrl || '',
    feeStatus: baseFree || incomingFree ? 'free' : 'not_listed',
    feeText: baseFree ? base.feeText : incomingFree ? incoming.feeText : base.feeText || incoming.feeText,
    sources: uniqueBy([...base.sources, ...incoming.sources], (source) => `${source.id}:${source.recordId}`),
  };
}

// Agency records are listed first so their names, links and notes win when the
// same place also appears in OpenStreetMap or another agency layer.
function mergeSites(osmSites, agencySites, otherSites = []) {
  const merged = [];
  const ordered = [...agencySites, ...otherSites, ...osmSites];

  for (const site of ordered) {
    let bestIndex = -1;
    let bestDistance = Infinity;
    for (let i = 0; i < merged.length; i += 1) {
      const existing = merged[i];
      const distance = distanceMeters(existing, site);
      const exactName =
        Boolean(site._normName) && site._normName === existing._normName && site._normName.length >= 4;
      if (!namesMatch(existing, site)) continue;
      const leftBase = stripStayDays(existing._normName || '');
      const rightBase = stripStayDays(site._normName || '');
      const nearSpelling =
        !exactName && leftBase.length >= 8 && rightBase.length >= 8 && oneLetterApart(leftBase, rightBase);
      // Exact name matches may sit up to a mile and a half apart between
      // sources (a 14-day area covers miles of desert). Near spellings may sit
      // a bit further apart. Loose matches must be close together.
      const limit = exactName ? 1500 : nearSpelling ? 2500 : 220;
      if (distance > limit) continue;
      if (distance < bestDistance) {
        bestDistance = distance;
        bestIndex = i;
      }
    }
    if (bestIndex === -1) {
      merged.push(site);
    } else {
      merged[bestIndex] = mergeSitePair(merged[bestIndex], site);
    }
  }

  return merged;
}

const PAID_TEXT_RE =
  /\$\s*[1-9]|\$\s*0*\.\d*[1-9]|\bpaid\b|\bfee\s+(?:is\s+)?(?:required|charged)\b|\bfees\s+(?:are\s+)?(?:required|charged)\b|\bcharges?\s+(?:a\s+)?fee\b|\bper night\b|\bnightly\b/i;
const FREE_PHRASE_RE =
  /\b(?:no|without)\s+fees?\b|\bno\s+fee\s+(?:is\s+)?(?:required|charged)\b|\bfee[- ]free\b|\bfree\b|\bno\s+cost\b|\bno\s+charge\b/gi;

// Agency names often arrive in ALL CAPS with shorthand like "DISP." or the
// typo "DIDP". Make them read like place names for the camper.
function tidySiteName(rawName) {
  let name = cleanSpaces(rawName);
  if (/[a-z]/.test(name)) return name;
  name = name
    .replace(/\bDIDP\.?\b/gi, 'Dispersed')
    .replace(/\bDISP\.?\b/gi, 'Dispersed');
  return titleCaseWords(name)
    .replace(/\bFr\b/g, 'FR')
    .replace(/\bFdr(\d)/g, 'FDR$1')
    .replace(/(\d)([a-z])\b/g, (_match, digit, letter) => `${digit}${letter.toUpperCase()}`);
}

// A merged site takes its name from one source and its type from another.
// The final name is the clearest signal, so set the type from it once more.
function refineCampType(site) {
  site.name = tidySiteName(site.name);
  const name = String(site.name || '').toLowerCase();
  // Any source name can say what kind of place this is, even when a different
  // source supplied the displayed name.
  const allNames = [name, ...(site._altNames || []).map((value) => String(value).toLowerCase())].join(' ');
  if (/\bdispersed\b/.test(allNames) || /\b14[- ]day\b/.test(allNames)) site.campType = 'dispersed';
  else if (/\bcampgrounds?\b/.test(name)) site.campType = 'campground';
  site.campLabel = CAMP_LABELS[site.campType] || CAMP_LABELS.other;
  return site;
}

// Last check before a site is sent to the app: it must be listed as free and
// nothing in its text may point to a price or a required fee.
function isFreeSite(site) {
  if (site.feeStatus !== 'free') return false;
  const blob = [
    site.name,
    site.feeText,
    site.description,
    ...(site.accessNotes || []),
    ...(site.amenities || []),
    ...(site.restrictions || []),
  ].join(' ');
  const withoutFreePhrases = blob.replace(FREE_PHRASE_RE, ' ');
  return !PAID_TEXT_RE.test(withoutFreePhrases);
}

function publicSite(site) {
  const { _normName, _exactName, _altNames, ...rest } = site;
  void _normName;
  void _exactName;
  void _altNames;
  return rest;
}

/* ------------------------------------------------------------------ */
/* API handlers                                                        */
/* ------------------------------------------------------------------ */

function parseBbox(raw) {
  if (typeof raw !== 'string') return null;
  const parts = raw.split(',').map(Number);
  if (parts.length !== 4 || parts.some((value) => !Number.isFinite(value))) return null;
  let [w, s, e, n] = parts;
  if (Math.abs(w) > 180 || Math.abs(e) > 180 || Math.abs(s) > 90 || Math.abs(n) > 90) return null;
  if (w > e) [w, e] = [e, w];
  if (s > n) [s, n] = [n, s];
  if (e - w < 0.0001 || n - s < 0.0001) return null;
  return { w, s, e, n };
}

async function settleSource(label, task) {
  try {
    const result = await task();
    return { ok: true, ...result };
  } catch (error) {
    console.warn(`[freecamp] ${label} failed:`, error?.message || error);
    return { ok: false, sites: [], rawCount: 0, error: error?.message || 'Source unavailable' };
  }
}

/* ------------------------------------------------------------------ */
/* Elevation                                                           */
/* ------------------------------------------------------------------ */

const ELEVATION_URL = 'https://api.open-meteo.com/v1/elevation';
const elevationCache = new Map();
const METERS_TO_FEET = 3.28084;

// Add elevation in feet to each site. Open-Meteo takes up to 100 points per
// call. A failed lookup leaves the field empty and never blocks the list.
async function addElevations(sites) {
  const pending = new Map();
  for (const site of sites) {
    if (site.custom) continue;
    const key = `${site.lat.toFixed(4)},${site.lng.toFixed(4)}`;
    const cached = elevationCache.get(key);
    if (cached !== undefined) {
      site.elevationFt = cached;
      continue;
    }
    if (!pending.has(key)) pending.set(key, []);
    pending.get(key).push(site);
  }
  const keys = [...pending.keys()];
  for (let start = 0; start < keys.length; start += 100) {
    const chunk = keys.slice(start, start + 100);
    try {
      const target = new URL(ELEVATION_URL);
      target.searchParams.set('latitude', chunk.map((key) => key.split(',')[0]).join(','));
      target.searchParams.set('longitude', chunk.map((key) => key.split(',')[1]).join(','));
      const data = await fetchJson(target, { headers: { Accept: 'application/json', 'User-Agent': USER_AGENT } }, 8000);
      const values = Array.isArray(data?.elevation) ? data.elevation : [];
      chunk.forEach((key, index) => {
        const meters = Number(values[index]);
        if (!Number.isFinite(meters)) return;
        const feet = Math.round(meters * METERS_TO_FEET);
        elevationCache.set(key, feet);
        for (const site of pending.get(key) || []) site.elevationFt = feet;
      });
    } catch (error) {
      console.warn('[freecamp] Elevation lookup failed:', error?.message || error);
      return;
    }
  }
}

async function buildSitesResponse(bbox) {
  const fetchedAt = new Date().toISOString();
  const { w, s, e, n } = bbox;
  const keyBase = `${w.toFixed(3)},${s.toFixed(3)},${e.toFixed(3)},${n.toFixed(3)}`;
  const osmKey = `osm:${keyBase}`;
  const usfsKey = `usfs:${keyBase}`;
  const usfsDisKey = `usfsd:${keyBase}`;
  const blmKey = `blm:${keyBase}`;
  const azKey = `az:${keyBase}`;
  const fedKey = `fed:${keyBase}`;
  const aaKey = `aa:${keyBase}`;

  const cachedOsm = getCachedArea(osmKey, bbox);
  const cachedUsfs = getCachedArea(usfsKey, bbox);
  const cachedUsfsDis = getCachedArea(usfsDisKey, bbox);
  const cachedBlm = getCachedArea(blmKey, bbox);
  const cachedAz = getCachedArea(azKey, bbox);
  const cachedFed = getCachedArea(fedKey, bbox);
  const cachedAa = getCachedArea(aaKey, bbox);

  const [osmResult, usfsResult, usfsDisResult, blmResult, azResult, fedResult, aaResult] = await Promise.all([
    cachedOsm
      ? Promise.resolve({ ok: true, ...cachedOsm })
      : settleSource('OpenStreetMap', async () => {
          const result = await fetchOsm(bbox, fetchedAt);
          setCached(osmKey, result, 10 * 60 * 1000, bbox);
          return result;
        }),
    cachedUsfs
      ? Promise.resolve({ ok: true, ...cachedUsfs })
      : settleSource('USFS', async () => {
          const result = await fetchUsfs(bbox, fetchedAt);
          setCached(usfsKey, result, 15 * 60 * 1000, bbox);
          return result;
        }),
    cachedUsfsDis
      ? Promise.resolve({ ok: true, ...cachedUsfsDis })
      : settleSource('USFS dispersed camping', async () => {
          const result = await fetchUsfsDispersed(bbox, fetchedAt);
          setCached(usfsDisKey, result, 15 * 60 * 1000, bbox);
          return result;
        }),
    cachedBlm
      ? Promise.resolve({ ok: true, ...cachedBlm })
      : settleSource('BLM', async () => {
          const [facilities, campsites] = await Promise.all([
            fetchBlm(bbox, fetchedAt),
            fetchBlmCampsites(bbox, fetchedAt),
          ]);
          const result = {
            rawCount: facilities.rawCount + campsites.rawCount,
            sites: [...facilities.sites, ...campsites.sites],
          };
          setCached(blmKey, result, 15 * 60 * 1000, bbox);
          return result;
        }),
    cachedAz
      ? Promise.resolve({ ok: true, ...cachedAz })
      : settleSource('Arizona Parks & Trails', async () => {
          const result = await fetchAzParks(bbox, fetchedAt);
          setCached(azKey, result, 15 * 60 * 1000, bbox);
          return result;
        }),
    cachedFed
      ? Promise.resolve({ ok: true, ...cachedFed })
      : settleSource('Recreation.gov federal campgrounds', async () => {
          const result = await fetchFedFree(bbox, fetchedAt);
          setCached(fedKey, result, 15 * 60 * 1000, bbox);
          return result;
        }),
    cachedAa
      ? Promise.resolve({ ok: true, ...cachedAa })
      : settleSource('American Adventurer free campsites', async () => {
          const result = await fetchAaFree(bbox, fetchedAt);
          setCached(aaKey, result, 15 * 60 * 1000, bbox);
          return result;
        }),
  ]);

  const usfsOk = usfsResult.ok || usfsDisResult.ok;
  const usfsSites = [...(usfsResult.sites || []), ...(usfsDisResult.sites || [])];
  if (!osmResult.ok && !usfsOk && !blmResult.ok && !azResult.ok && !fedResult.ok && !aaResult.ok) {
    const error = new Error('All campsite data sources are unavailable right now. Try again in a moment.');
    error.statusCode = 503;
    throw error;
  }

  const osmSites = osmResult.sites.map((site) => ({ ...site, fetchedAt }));
  const agencySites = [...usfsSites, ...blmResult.sites].map((site) => ({ ...site, fetchedAt }));
  // Arizona's statewide layer repeats USFS and BLM campgrounds, often pinned to
  // the nearest town instead of the campground. When a federal source already
  // lists the same name, keep the federal record and drop the state copy.
  const federalNames = new Set(
    agencySites.map((site) => site._normName).filter((name) => name && name.length >= 4),
  );
  const azSites = azResult.sites.filter(
    (site) => !(site._normName && site._normName.length >= 4 && federalNames.has(site._normName)),
  );
  const otherSites = [...azSites, ...aaResult.sites, ...fedResult.sites].map((site) => ({ ...site, fetchedAt }));
  // Freecamp only shows free campsites. Anything with a fee or without a free
  // listing is removed here, before the app or the user sees it.
  const merged = mergeSites(osmSites, agencySites, otherSites)
    .filter(isFreeSite)
    .map(refineCampType);
  await addElevations(merged);
  const publicMerged = merged.map(publicSite);
  publicMerged.sort((a, b) => a.name.localeCompare(b.name));
  const finalSites = publicMerged;

  const sources = [
    {
      id: 'osm',
      name: 'OpenStreetMap',
      ok: osmResult.ok,
      rawCount: osmResult.rawCount,
      keptCount: osmSites.length,
      error: osmResult.ok ? undefined : osmResult.error,
    },
    {
      id: 'usfs',
      name: 'USDA Forest Service',
      ok: usfsOk,
      rawCount: (usfsResult.rawCount || 0) + (usfsDisResult.rawCount || 0),
      keptCount: usfsSites.length,
      error: usfsOk ? undefined : usfsResult.error || usfsDisResult.error,
    },
    {
      id: 'blm',
      name: 'Bureau of Land Management',
      ok: blmResult.ok,
      rawCount: blmResult.rawCount,
      keptCount: blmResult.sites.length,
      error: blmResult.ok ? undefined : blmResult.error,
    },
    {
      id: 'az',
      name: 'Arizona State Parks & Trails',
      ok: azResult.ok,
      rawCount: azResult.rawCount,
      keptCount: azResult.sites.length,
      error: azResult.ok ? undefined : azResult.error,
    },
    {
      id: 'fed',
      name: 'Recreation.gov federal campgrounds',
      ok: fedResult.ok,
      rawCount: fedResult.rawCount,
      keptCount: fedResult.sites.length,
      error: fedResult.ok ? undefined : fedResult.error,
    },
    {
      id: 'aa',
      name: 'American Adventurer (ODbL)',
      ok: aaResult.ok,
      rawCount: aaResult.rawCount,
      keptCount: aaResult.sites.length,
      error: aaResult.ok ? undefined : aaResult.error,
    },
  ];

  return { sites: finalSites, sources, bbox: [w, s, e, n], fetchedAt };
}

function geocodeQuery(raw) {
  return cleanSpaces(raw).slice(0, 180);
}

let nominatimQueue = Promise.resolve();
let lastNominatimAt = 0;

function runNominatim(task) {
  const run = nominatimQueue.then(task, task);
  nominatimQueue = run.catch(() => {});
  return run;
}

async function nominatimGeocode(query) {
  return runNominatim(async () => {
    const wait = Math.max(0, 1100 - (Date.now() - lastNominatimAt));
    if (wait > 0) await sleep(wait);
    lastNominatimAt = Date.now();
    const target = new URL(NOMINATIM_URL);
    target.searchParams.set('format', 'jsonv2');
    target.searchParams.set('q', query);
    target.searchParams.set('countrycodes', 'us');
    target.searchParams.set('limit', '6');
    target.searchParams.set('addressdetails', '1');
    target.searchParams.set('accept-language', 'en-US,en');
    const data = await fetchJson(
      target,
      { headers: { Accept: 'application/json', 'User-Agent': USER_AGENT } },
      20000,
    );
    if (!Array.isArray(data)) throw new Error('Geocoder returned an unexpected response.');
    return data.map((item) => {
      const bbox = Array.isArray(item.boundingbox)
        ? [Number(item.boundingbox[2]), Number(item.boundingbox[0]), Number(item.boundingbox[3]), Number(item.boundingbox[1])]
        : null;
      const validBbox = bbox && bbox.every(Number.isFinite) ? bbox : null;
      const displayName = cleanSpaces(item.display_name || item.name || query);
      return {
        id: String(item.place_id ?? `${item.lat},${item.lon}`),
        name: cleanSpaces(item.name || displayName.split(',')[0] || query),
        displayName,
        lat: Number(item.lat),
        lon: Number(item.lon),
        type: String(item.type || ''),
        addresstype: String(item.addresstype || ''),
        category: String(item.category || ''),
        bbox: validBbox,
      };
    });
  });
}

// Backup place search for hosts that OpenStreetMap's Nominatim refuses to answer.
async function photonGeocode(query) {
  const target = new URL(PHOTON_URL);
  target.searchParams.set('q', query);
  target.searchParams.set('limit', '12');
  target.searchParams.set('lang', 'en');
  const data = await fetchJson(
    target,
    { headers: { Accept: 'application/json', 'User-Agent': USER_AGENT } },
    20000,
  );
  const features = Array.isArray(data?.features) ? data.features : [];
  return features
    .filter((feature) => String(feature?.properties?.countrycode || '').toUpperCase() === 'US')
    .filter((feature) => Array.isArray(feature?.geometry?.coordinates))
    .slice(0, 6)
    .map((feature) => {
      const p = feature.properties || {};
      const [lon, lat] = feature.geometry.coordinates.map(Number);
      const street = [p.housenumber, p.street].filter(Boolean).join(' ');
      const parts = uniq([p.name, street, p.city, p.state, p.postcode, p.country].map((v) => cleanSpaces(v)));
      const displayName = parts.join(', ') || query;
      const extent = Array.isArray(p.extent) ? p.extent.map(Number) : null;
      const bbox = extent && extent.length === 4 && extent.every(Number.isFinite)
        ? [extent[0], extent[3], extent[2], extent[1]]
        : null;
      return {
        id: `photon-${p.osm_type || 'x'}${p.osm_id ?? `${lat},${lon}`}`,
        name: cleanSpaces(p.name || p.city || displayName.split(',')[0] || query),
        displayName,
        lat,
        lon,
        type: String(p.type || p.osm_value || ''),
        addresstype: String(p.type || ''),
        category: String(p.osm_key || ''),
        bbox,
      };
    })
    .filter((item) => Number.isFinite(item.lat) && Number.isFinite(item.lon));
}

// ArcGIS place search. The same ArcGIS network already serves the USFS and BLM camp data.
async function arcgisGeocode(query) {
  const target = new URL(ARCGIS_GEOCODE_URL);
  target.searchParams.set('SingleLine', query);
  target.searchParams.set('f', 'json');
  target.searchParams.set('maxLocations', '8');
  target.searchParams.set('sourceCountry', 'USA');
  target.searchParams.set('outFields', 'PlaceName,City,RegionAbbr');
  const data = await fetchJson(
    target,
    { headers: { Accept: 'application/json', 'User-Agent': USER_AGENT } },
    20000,
  );
  const candidates = Array.isArray(data?.candidates) ? data.candidates : [];
  return candidates
    .filter((item) => Number.isFinite(Number(item?.location?.x)) && Number.isFinite(Number(item?.location?.y)))
    .filter((item) => Number(item.score ?? 100) >= 60)
    .slice(0, 6)
    .map((item, index) => {
      const lon = Number(item.location.x);
      const lat = Number(item.location.y);
      const attrs = item.attributes || {};
      const displayName = cleanSpaces(item.address || attrs.PlaceName || attrs.City || query);
      const name = cleanSpaces(attrs.PlaceName || attrs.City || displayName.split(',')[0] || query);
      const extent = item.extent;
      const bbox =
        extent && [extent.xmin, extent.ymin, extent.xmax, extent.ymax].every((n) => Number.isFinite(Number(n)))
          ? [Number(extent.xmin), Number(extent.ymin), Number(extent.xmax), Number(extent.ymax)]
          : null;
      return {
        id: `arcgis-${index}-${lat},${lon}`,
        name,
        displayName,
        lat,
        lon,
        type: String(item.attributes?.Addr_type || item.attributes?.Type || ''),
        addresstype: '',
        category: '',
        bbox,
      };
    });
}

// Last resort: Wikipedia's search index finds towns, parks and landmarks with coordinates.
async function wikipediaGeocode(query) {
  const target = new URL(WIKIPEDIA_GEO_URL);
  target.searchParams.set('action', 'query');
  target.searchParams.set('generator', 'search');
  target.searchParams.set('gsrsearch', query);
  target.searchParams.set('gsrlimit', '6');
  target.searchParams.set('prop', 'coordinates');
  target.searchParams.set('colimit', 'max');
  target.searchParams.set('format', 'json');
  const data = await fetchJson(
    target,
    { headers: { Accept: 'application/json', 'User-Agent': USER_AGENT } },
    15000,
  );
  const pages = Object.values(data?.query?.pages || {});
  return pages
    .filter((page) => Array.isArray(page?.coordinates) && page.coordinates[0])
    .sort((a, b) => Number(a.index ?? 99) - Number(b.index ?? 99))
    .slice(0, 6)
    .map((page) => {
      const lat = Number(page.coordinates[0].lat);
      const lon = Number(page.coordinates[0].lon);
      const title = cleanSpaces(page.title || query);
      return {
        id: `wiki-${page.pageid ?? `${lat},${lon}`}`,
        name: title,
        displayName: title,
        lat,
        lon,
        type: '',
        addresstype: '',
        category: '',
        bbox: null,
      };
    })
    .filter((item) => Number.isFinite(item.lat) && Number.isFinite(item.lon));
}

function isInUnitedStates(lat, lng) {
  const inLower48 = lat >= 24 && lat <= 50.5 && lng >= -125.5 && lng <= -66.5;
  const inAlaska = lat >= 50.5 && lat <= 72.5 && ((lng >= -180 && lng <= -128) || (lng >= 170 && lng <= 180));
  const inHawaii = lat >= 18 && lat <= 23.5 && lng >= -161.5 && lng <= -154;
  const inPuertoRico = lat >= 17.5 && lat <= 18.7 && lng >= -67.9 && lng <= -65.1;
  return inLower48 || inAlaska || inHawaii || inPuertoRico;
}

// Keep place search inside the United States and remove repeated listings of the same place.
function cleanGeocodeResults(results) {
  const seen = new Set();
  const kept = [];
  for (const item of results) {
    if (!item || !Number.isFinite(item.lat) || !Number.isFinite(item.lon)) continue;
    if (!isInUnitedStates(item.lat, item.lon)) continue;
    const key = `${cleanSpaces(item.name).toLowerCase()}|${cleanSpaces(item.displayName).toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    kept.push(item);
  }
  return kept;
}

const GEOCODERS = [
  ['OpenStreetMap Nominatim', nominatimGeocode],
  ['ArcGIS', arcgisGeocode],
  ['Photon', photonGeocode],
  ['Wikipedia', wikipediaGeocode],
];

async function geocode(rawQuery) {
  const query = geocodeQuery(rawQuery);
  if (query.length < 2) return [];
  const cacheKey = `geo:${query.toLowerCase()}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  let results = null;
  let answered = false;
  for (const [name, lookup] of GEOCODERS) {
    try {
      const found = await lookup(query);
      if (Array.isArray(found)) {
        answered = true;
        if (found.length > 0) {
          results = found;
          break;
        }
      }
    } catch (error) {
      console.warn(`[freecamp] ${name} place search failed:`, error?.message || error);
    }
  }
  // A service answered with an empty list: the place was simply not found.
  if (!results && !answered) throw new Error('All place search services failed.');

  const finalResults = cleanGeocodeResults(results || []);
  setCached(cacheKey, finalResults, finalResults.length > 0 ? 24 * 60 * 60 * 1000 : 5 * 60 * 1000);
  return finalResults;
}

/* ------------------------------------------------------------------ */
/* HTTP server                                                         */
/* ------------------------------------------------------------------ */

export function createApiApp() {
  const api = express.Router();

  api.get('/sites', async (req, res) => {
    const bbox = parseBbox(req.query.bbox);
    if (!bbox) {
      res.status(400).json({ error: 'Send a valid bbox=west,south,east,north.' });
      return;
    }
    const width = bbox.e - bbox.w;
    const height = bbox.n - bbox.s;
    if (width * height > MAX_AREA_DEG2 || width > MAX_SPAN_DEG || height > MAX_SPAN_DEG) {
      res.status(400).json({
        error: 'This map view is too large. Zoom in to load campsites.',
        code: 'AREA_TOO_LARGE',
      });
      return;
    }
    try {
      const payload = await buildSitesResponse(bbox);
      res.set('Cache-Control', 'no-store');
      res.json(payload);
    } catch (error) {
      console.error('[freecamp] /api/sites failed:', error?.message || error);
      if (error?.statusCode) {
        res.status(error.statusCode).json({ error: error.message });
        return;
      }
      res.status(500).json({ error: 'Could not load campsites. Try again.' });
    }
  });

  api.get('/geocode', async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    if (geocodeQuery(q).length < 2) {
      res.json({ results: [] });
      return;
    }
    try {
      const results = await geocode(q);
      res.set('Cache-Control', 'no-store');
      res.json({ results });
    } catch (error) {
      console.warn('[freecamp] /api/geocode failed:', error?.message || error);
      res.status(502).json({ error: 'Place search is unavailable right now. Try coordinates instead.' });
    }
  });

  api.get('/health', (_req, res) => {
    res.json({ ok: true, service: 'freecamp' });
  });

  return api;
}

async function start() {
  const app = express();
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });
  app.get('/health', (_req, res) => {
    res.json({ ok: true, service: 'freecamp' });
  });
  app.get('/robots.txt', (_req, res) => {
    res.type('text/plain').send('User-agent: *\nAllow: /\nDisallow: /api/\n');
  });
  app.get('/favicon.ico', (_req, res) => {
    res.sendFile(path.join(DIST, 'icons', 'icon-32.png'));
  });
  app.use('/api', createApiApp());

  if (IS_DEV) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      root: ROOT,
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    if (!fs.existsSync(path.join(DIST, 'index.html'))) {
      console.error('No production build found. Run "npm run build" first.');
      process.exit(1);
    }
    app.get('/sw.js', (_req, res) => {
      res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.set('Service-Worker-Allowed', '/');
      res.type('application/javascript');
      res.sendFile(path.join(DIST, 'sw.js'));
    });
    app.get('/manifest.webmanifest', (_req, res) => {
      res.type('application/manifest+json');
      res.set('Cache-Control', 'public, max-age=3600');
      res.sendFile(path.join(DIST, 'manifest.webmanifest'));
    });
    app.use(express.static(DIST, { maxAge: '1h', index: false }));
    app.get(/^(?!\/api\/).*/, (_req, res) => {
      res.sendFile(path.join(DIST, 'index.html'));
    });
  }

  // Keep bad requests small and return JSON for API errors.
  app.use((error, _req, res, next) => {
    if (res.headersSent) {
      next(error);
      return;
    }
    if (error?.type === 'entity.too.large' || error?.type === 'entity.parse.failed') {
      res.status(400).json({ error: 'Bad request.' });
      return;
    }
    next(error);
  });

  app.listen(PORT, '0.0.0.0', () => {
    const mode = IS_DEV ? 'development' : 'production';
    console.log(`Freecamp (${mode}) is running at http://localhost:${PORT}`);
  });
}

if (process.env.FREECAMP_NO_START !== '1') {
  start().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
