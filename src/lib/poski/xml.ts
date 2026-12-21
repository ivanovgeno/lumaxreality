/* Small, dependency-free XML reader for the Poski REAL export (plain elements, attributes, text, CDATA). */

export type XNode = { name: string; attrs: Record<string, string>; children: XNode[]; text: string };

const ENT: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const decode = (s: string) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) =>
    e[0] === "#" ? String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : (ENT[e] ?? m),
  );

export function parseXml(xml: string): XNode {
  const root: XNode = { name: "#root", attrs: {}, children: [], text: "" };
  const stack: XNode[] = [root];
  const re = /<!\[CDATA\[([\s\S]*?)\]\]>|<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!DOCTYPE[^>]*>|<\/([^\s>]+)\s*>|<([^\s/>]+)((?:\s+[^\s=/>]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml))) {
    const top = stack[stack.length - 1];
    if (m[1] !== undefined) top.text += m[1];
    else if (m[2] !== undefined) {
      if (stack.length > 1 && top.name === m[2]) stack.pop();
      else throw new Error(`XML: neočekávané </${m[2]}>`);
    } else if (m[3] !== undefined) {
      const attrs: Record<string, string> = {};
      for (const a of m[4].matchAll(/([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) attrs[a[1]] = decode(a[2] ?? a[3] ?? "");
      const node: XNode = { name: m[3], attrs, children: [], text: "" };
      top.children.push(node);
      if (!m[5]) stack.push(node);
    } else if (m[6] !== undefined) top.text += decode(m[6]);
  }
  if (stack.length !== 1) throw new Error(`XML: neuzavřený prvek <${stack[stack.length - 1].name}>`);
  return root;
}

/** First child with this name. */
export const child = (n: XNode | undefined, name: string) => n?.children.find((c) => c.name === name);
/** All children with this name. */
export const children = (n: XNode | undefined, name: string) => n?.children.filter((c) => c.name === name) ?? [];
/** Trimmed text of a child, or null when missing or empty. */
export function text(n: XNode | undefined, name: string): string | null {
  const t = child(n, name)?.text.trim();
  return t ? t : null;
}
/** Number in a child (accepts a decimal comma), or null. */
export function num(n: XNode | undefined, name: string): number | null {
  const t = text(n, name);
  if (t === null) return null;
  const v = Number(t.replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(v) ? v : null;
}
/** The codebook key of a child (<x klic="3">text</x>), or null. */
export function key(n: XNode | undefined, name: string): number | null {
  const k = child(n, name)?.attrs.klic;
  return k === undefined || k === "" ? null : Number(k);
}
