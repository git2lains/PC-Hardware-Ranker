const ALIAS_REPLACEMENTS: Array<[RegExp, string]> = [
  [/\br9\b/gi, 'ryzen 9'],
  [/\br7\b/gi, 'ryzen 7'],
  [/\br5\b/gi, 'ryzen 5'],
  [/\br3\b/gi, 'ryzen 3'],
  [/\bu9\b/gi, 'ultra 9'],
  [/\bu7\b/gi, 'ultra 7'],
  [/\bu5\b/gi, 'ultra 5'],
];

/**
 * Normalize string to compact alphanumeric form (no spaces or hyphens) for forgiving lookup.
 */
export function normalizeCompact(text: string): string {
  return text.toLowerCase().replace(/[\s\-_().+/]+/g, '');
}

/**
 * Expand common Chinese/hardware shorthand like r7 -> ryzen 7, u7 -> ultra 7.
 */
function expandAliases(query: string): string {
  let result = query.trim();
  for (const [pattern, replacement] of ALIAS_REPLACEMENTS) {
    result = result.replace(pattern, replacement);
  }
  return result;
}

/**
 * Match hardware model name (and optional spec) against user search query.
 * Handles hyphens/spaces transparently (e.g. `i5-12600kf` matches `Intel Core i5 12600KF`,
 * `4070tisuper` matches `NVIDIA GeForce RTX 4070 Ti SUPER`, `r7 7800x3d` matches `AMD Ryzen 7 7800X3D`).
 */
export function matchHardware(name: string, query: string, spec = ''): boolean {
  const trimmed = query.trim();
  if (!trimmed) return true;

  const expanded = expandAliases(trimmed);
  const targetText = `${name} ${spec}`.toLowerCase();
  const compactTarget = normalizeCompact(name);
  const compactQuery = normalizeCompact(expanded);

  if (compactQuery && compactTarget.includes(compactQuery)) {
    return true;
  }

  const tokens = expanded
    .toLowerCase()
    .split(/[\s\-_]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  if (tokens.length === 0) return true;

  return tokens.every((token) => {
    if (targetText.includes(token)) return true;
    const compactToken = normalizeCompact(token);
    return compactToken.length > 0 && compactTarget.includes(compactToken);
  });
}
