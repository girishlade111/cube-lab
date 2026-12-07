import tokens from "../tokens/theme.json";

function readPath(path) {
  // inv: current points at the token node reached after consuming each path segment.
  let current = tokens;
  for (const segment of path.split(".")) {
    // term: segment advances through the finite path parts.
    current = current[segment];
    if (current === undefined) throw new Error(`Unknown design token: ${path}`);
  }
  return current;
}

function resolve(value) {
  if (typeof value === "string" && /^\{.+\}$/.test(value)) {
    return resolve(readPath(value.slice(1, -1)).$value);
  }
  if (Array.isArray(value)) return `cubic-bezier(${value.join(", ")})`;
  return value;
}

function applyTokens(group, prefix = "") {
  // inv: every token in this group has either been applied or expanded recursively.
  for (const [name, token] of Object.entries(group)) {
    // term: the finite set of group entries is consumed once.
    if (!token || typeof token !== "object" || !("$value" in token)) continue;
    const key = prefix ? `${prefix}-${name}` : name;
    document.documentElement.style.setProperty(`--${key}`, resolve(token.$value));
  }
}

applyTokens(tokens.semantic);

export function getToken(path) {
  return resolve(readPath(path).$value);
}

export function getTokenValue(path) {
  const value = readPath(path).$value;
  return Array.isArray(value) ? value : resolve(value);
}