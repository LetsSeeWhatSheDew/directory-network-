// lib/reportAlias.ts: hidden store names for the public sample report.
// The sample's own store is "Your store"; the others are Store A, B, ... in
// the order given (the report's table order), then by first use for any
// store that only appears in a price list. Same slug, same letter, always.
export function letterName(i: number): string {
  let n = i;
  let s = "";
  do {
    s = String.fromCharCode(65 + (n % 26)) + s;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return `Store ${s}`;
}

export function storeAliases(self: string, ordered: string[]): (slug: string) => string {
  const map = new Map<string, string>([[self, "Your store"]]);
  let next = 0;
  const add = (slug: string) => {
    if (!map.has(slug)) map.set(slug, letterName(next++));
    return map.get(slug)!;
  };
  ordered.forEach(add);
  return add;
}
