/**
 * Pure parser utilities for TopCPU ranking HTML pages.
 * Used by both `scripts/sync-gitlab.mjs` and Vitest unit tests.
 */

export const TOPCPU_ORIGIN = 'https://www.topcpu.net';

export const DATA_SOURCES = {
  cpuSingle: `${TOPCPU_ORIGIN}/cpu-r/cinebench-r23-single-core`,
  cpuMulti: `${TOPCPU_ORIGIN}/cpu-r/cinebench-r23-multi-core`,
  gpuTimeSpy: `${TOPCPU_ORIGIN}/gpu-r/3dmark-time-spy`,
};

const NAMED_ENTITIES = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

/**
 * Decode basic & numeric (decimal/hex) HTML entities, strip zero-width characters,
 * and normalize whitespace in a single pass.
 * @param {string} input
 * @returns {string}
 */
export function decodeHtmlText(input) {
  return String(input)
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/&(?:#x([0-9a-f]+)|#(\d+)|(amp|lt|gt|quot|apos|nbsp));/gi, (full, hex, dec, named) => {
      if (hex !== undefined) {
        const cp = parseInt(hex, 16);
        return cp >= 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : full;
      }
      if (dec !== undefined) {
        const cp = Number(dec);
        return cp >= 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : full;
      }
      if (named !== undefined) {
        return NAMED_ENTITIES[named.toLowerCase()] ?? full;
      }
      return full;
    })
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Detect CPU brand from TopCPU bar class and model name.
 * @param {string} name
 * @param {string} barClass
 * @returns {'AMD' | 'Intel' | 'Apple' | 'Other'}
 */
export function detectCpuBrand(name, barClass) {
  if (/bg-orange-500/i.test(barClass) || /^AMD\b/i.test(name)) return 'AMD';
  if (/bg-blue-500/i.test(barClass) || /^Intel\b/i.test(name)) return 'Intel';
  if (/^Apple\b/i.test(name)) return 'Apple';
  return 'Other';
}

/**
 * Detect GPU brand from TopCPU bar class and model name.
 * @param {string} name
 * @param {string} barClass
 * @returns {'NVIDIA' | 'AMD' | 'Intel' | 'Other'}
 */
export function detectGpuBrand(name, barClass) {
  if (/bg-nvidia/i.test(barClass) || /\b(NVIDIA|GeForce|RTX|GTX|Titan|Quadro)\b/i.test(name)) {
    return 'NVIDIA';
  }
  if (/bg-amd/i.test(barClass) || /\b(AMD|Radeon|RX)\b/i.test(name)) {
    return 'AMD';
  }
  if (/bg-intel/i.test(barClass) || /\b(Intel|Arc|Iris|UHD)\b/i.test(name)) {
    return 'Intel';
  }
  return 'Other';
}

/**
 * Check whether a CPU model belongs to AMD X3D (3D V-Cache) family.
 * @param {string} name
 * @returns {boolean}
 */
export function detectIsX3D(name) {
  return /x3d\b/i.test(name);
}

/**
 * Parse TopCPU ranking items from HTML string.
 * @param {string} html
 * @returns {Array<{ id: string, name: string, url: string, spec: string, score: number, barClass: string }>}
 */
export function parseTopCpuItems(html) {
  const results = [];
  const itemRegex =
    /<div\s+id="(rr\d+)"\s+class="[^"]*">([\s\S]*?)<div\s+class="bg-gray-300[\s\S]*?<div\s+class=['"]([^'"]+)['"]/g;

  let match;
  while ((match = itemRegex.exec(html)) !== null) {
    const id = match[1];
    const block = match[2];
    const barClass = match[3].trim();

    const linkMatch = block.match(/<a[^>]*href=['"]([^'"]+)['"][^>]*>([\s\S]*?)<\/a>/i);
    if (!linkMatch) continue;

    const href = linkMatch[1].trim();
    const name = decodeHtmlText(linkMatch[2]);
    if (!name) continue;

    const specMatch = block.match(/<span[^>]*class="[^"]*text-gray-400[^"]*"[^>]*>([\s\S]*?)<\/span>/i);
    const spec = specMatch ? decodeHtmlText(specMatch[1]) : '';

    const scoreMatch = block.match(/<span[^>]*class="[^"]*font-bold[^"]*"[^>]*>\s*([\d,]+)\s*<\/span>/i);
    if (!scoreMatch) continue;

    const score = Number(scoreMatch[1].replace(/,/g, ''));
    if (!Number.isFinite(score) || score <= 0) continue;

    const url = href.startsWith('http')
      ? href
      : `${TOPCPU_ORIGIN}${href.startsWith('/') ? '' : '/'}${href}`;

    results.push({
      id,
      name,
      url,
      spec,
      score,
      barClass,
    });
  }

  return results;
}

/**
 * Merge single-core, multi-core CPU lists and GPU list into deterministic normalized dataset.
 * @param {string} singleHtml
 * @param {string} multiHtml
 * @param {string} gpuHtml
 */
export function buildHardwareDataset(singleHtml, multiHtml, gpuHtml) {
  const singleItems = parseTopCpuItems(singleHtml);
  const multiItems = parseTopCpuItems(multiHtml);
  const gpuItems = parseTopCpuItems(gpuHtml);

  const singleMap = new Map(singleItems.map((item) => [item.id, item]));
  const cpus = [];

  for (const multiItem of multiItems) {
    const singleItem = singleMap.get(multiItem.id);
    if (!singleItem) continue;

    const name = multiItem.name || singleItem.name;
    const barClass = multiItem.barClass || singleItem.barClass;
    const isX3D = detectIsX3D(name);

    cpus.push({
      id: multiItem.id,
      name,
      brand: detectCpuBrand(name, barClass),
      spec: multiItem.spec || singleItem.spec,
      url: multiItem.url || singleItem.url,
      singleCore: singleItem.score,
      multiCore: multiItem.score,
      isX3D,
    });
  }

  // Deterministic sort: multiCore desc, singleCore desc, id asc
  cpus.sort((a, b) => {
    if (b.multiCore !== a.multiCore) return b.multiCore - a.multiCore;
    if (b.singleCore !== a.singleCore) return b.singleCore - a.singleCore;
    return a.id.localeCompare(b.id);
  });

  // Deduplicate GPUs by id and sort deterministically
  const gpuSeen = new Set();
  const gpus = [];
  for (const item of gpuItems) {
    if (gpuSeen.has(item.id)) continue;
    gpuSeen.add(item.id);
    gpus.push({
      id: item.id,
      name: item.name,
      brand: detectGpuBrand(item.name, item.barClass),
      spec: item.spec,
      url: item.url,
      timeSpy: item.score,
    });
  }

  gpus.sort((a, b) => {
    if (b.timeSpy !== a.timeSpy) return b.timeSpy - a.timeSpy;
    return a.id.localeCompare(b.id);
  });

  return { cpus, gpus };
}
