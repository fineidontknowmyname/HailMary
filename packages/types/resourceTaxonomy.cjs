const RESOURCE_TYPES = ['course', 'doc', 'video', 'practice', 'project', 'roadmap', 'interview', 'opensource'];
const DEPTH_LEVELS = ['surface', 'guided', 'deep', 'foundational'];
const TYPE_ALIASES = { documentation: 'doc', docs: 'doc', 'open-source': 'opensource', 'open source': 'opensource', 'road map': 'roadmap' };
function normalize(value, canonical, aliases = {}) {
  if (typeof value !== 'string' || !value.trim()) return null;
  const key = value.trim().toLowerCase();
  return canonical.includes(key) ? key : Object.prototype.hasOwnProperty.call(aliases, key) ? aliases[key] : value;
}
exports.RESOURCE_TYPES = RESOURCE_TYPES;
exports.DEPTH_LEVELS = DEPTH_LEVELS;
exports.TYPE_ALIASES = TYPE_ALIASES;
exports.normalizeResourceType = value => normalize(value, RESOURCE_TYPES, TYPE_ALIASES);
exports.normalizeDepth = value => normalize(value, DEPTH_LEVELS);
