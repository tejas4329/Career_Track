export const SKILL_ALIASES = {
  express: 'Express.js',
  'express.js': 'Express.js',
  expressjs: 'Express.js',
  node: 'Node.js',
  'node.js': 'Node.js',
  nodejs: 'Node.js',
  postgres: 'PostgreSQL',
  postgresql: 'PostgreSQL',
};

/**
 * Normalize a skill name using the shared alias map while preserving
 * trimmed names that do not have a canonical alias entry.
 */
export function normalizeSkillName(name) {
  if (typeof name !== 'string') return '';
  const trimmed = name.trim();
  if (!trimmed) return '';
  return SKILL_ALIASES[trimmed.toLowerCase()] || trimmed;
}

/**
 * Return all known alias keys (lowercase) plus the canonical name (lowercase)
 * for a given skill name.
 */
export function getSkillAliases(name) {
  const canonical = normalizeSkillName(name);
  if (!canonical) return [];
  const canonicalLower = canonical.toLowerCase();
  const aliases = new Set([canonicalLower]);
  if (typeof name === 'string' && name.trim()) {
    aliases.add(name.trim().toLowerCase());
  }
  for (const [alias, target] of Object.entries(SKILL_ALIASES)) {
    if (target.toLowerCase() === canonicalLower) {
      aliases.add(alias.toLowerCase());
    }
  }
  return Array.from(aliases);
}

