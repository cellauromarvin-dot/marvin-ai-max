const MAX_CONTEXT_JSON_CHARS = 7000;
const MAX_VALUE_CHARS = 800;
const MAX_ARRAY_ITEMS = 8;
const MAX_OBJECT_KEYS = 16;

// Reduce untrusted client context before serialization, not after it.
export function buildAgentContext(input = {}) {
  let remaining = 6400;

  function clean(value, depth = 0) {
    if (remaining <= 0) return undefined;
    if (value === null || typeof value === "boolean" || typeof value === "number") {
      const cost = JSON.stringify(value).length;
      if (cost > remaining) return undefined;
      remaining -= cost;
      return value;
    }
    if (typeof value === "string") {
      let low = 0;
      let high = Math.min(value.length, MAX_VALUE_CHARS);
      while (low < high) {
        const middle = Math.ceil((low + high) / 2);
        if (JSON.stringify(value.slice(0, middle)).length <= remaining) low = middle;
        else high = middle - 1;
      }
      const result = value.slice(0, low);
      remaining -= JSON.stringify(result).length;
      return result;
    }
    if (depth >= 4) return undefined;

    if (Array.isArray(value)) {
      const result = [];
      remaining -= 2;
      for (const item of value.slice(0, MAX_ARRAY_ITEMS)) {
        if (remaining <= 0) break;
        const safe = clean(item, depth + 1);
        if (safe !== undefined) {
          if (result.length) remaining -= 1;
          result.push(safe);
        }
      }
      return result;
    }

    if (typeof value === "object") {
      const result = {};
      let count = 0;
      remaining -= 2;
      for (const key in value) {
        if (!Object.prototype.hasOwnProperty.call(value, key)) continue;
        if (count >= MAX_OBJECT_KEYS || remaining <= 0) break;
        if (key === "__proto__" || key === "prototype" || key === "constructor") continue;
        const safeKey = key.slice(0, 80);
        const keyCost = JSON.stringify(safeKey).length + 1;
        if (keyCost > remaining) break;
        remaining -= keyCost;
        const safeValue = clean(value[key], depth + 1);
        if (safeValue !== undefined) {
          if (count) remaining -= 1;
          result[safeKey] = safeValue;
        }
        count += 1;
      }
      return result;
    }
    return undefined;
  }

  const context = {};
  const limits = { projects: 5, memories: 5, recentMissions: 8 };
  for (const [field, limit] of Object.entries(limits)) {
    const values = Array.isArray(input?.[field]) ? input[field].slice(0, limit) : [];
    context[field] = values.map(value => clean(value)).filter(value => value !== undefined);
  }

  const serialized = JSON.stringify(context);
  // Defensive final guard; the structured limits above normally keep this below the cap.
  return serialized.length <= MAX_CONTEXT_JSON_CHARS
    ? serialized
    : JSON.stringify({ projects: [], memories: [], recentMissions: [] });
}
