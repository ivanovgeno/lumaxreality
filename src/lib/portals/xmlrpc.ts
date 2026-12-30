/* Minimal XML-RPC client (the Sreality import interface speaks XML-RPC). */

export type RpcValue =
  | string
  | number
  | boolean
  | null
  | RpcValue[]
  | { [k: string]: RpcValue }
  | Base64
  | Int
  | Double;

export class Base64 {
  constructor(public data: Buffer) {}
}
/** Force an integer even when the JS number happens to be whole-valued floats elsewhere. */
export class Int {
  constructor(public value: number) {}
}

/** Force a decimal number: an interface that asks for a float may refuse 5000000 sent as an integer. */
export class Double {
  constructor(public value: number) {}
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function encode(v: RpcValue): string {
  if (v === null || v === undefined) return "<value><nil/></value>";
  if (v instanceof Base64) return `<value><base64>${v.data.toString("base64")}</base64></value>`;
  if (v instanceof Int) return `<value><int>${Math.trunc(v.value)}</int></value>`;
  if (v instanceof Double) return `<value><double>${Number.isInteger(v.value) ? v.value.toFixed(1) : v.value}</double></value>`;
  if (typeof v === "boolean") return `<value><boolean>${v ? 1 : 0}</boolean></value>`;
  if (typeof v === "number")
    return Number.isInteger(v) ? `<value><int>${v}</int></value>` : `<value><double>${v}</double></value>`;
  if (typeof v === "string") return `<value><string>${esc(v)}</string></value>`;
  if (Array.isArray(v)) return `<value><array><data>${v.map(encode).join("")}</data></array></value>`;
  return `<value><struct>${Object.entries(v)
    .filter(([, x]) => x !== undefined)
    .map(([k, x]) => `<member><name>${esc(k)}</name>${encode(x as RpcValue)}</member>`)
    .join("")}</struct></value>`;
}

export function buildCall(method: string, params: RpcValue[]): string {
  return `<?xml version="1.0" encoding="UTF-8"?><methodCall><methodName>${method}</methodName><params>${params
    .map((p) => `<param>${encode(p)}</param>`)
    .join("")}</params></methodCall>`;
}

/* Small tolerant parser for methodResponse documents. */
function parseValue(xml: string, i: { p: number }): unknown {
  const skip = () => {
    while (/\s/.test(xml[i.p])) i.p++;
  };
  const open = () => {
    skip();
    const m = /^<([a-zA-Z0-9.]+)(\/?)>/.exec(xml.slice(i.p));
    if (!m) throw new Error("XML-RPC parse error near " + xml.slice(i.p, i.p + 40));
    i.p += m[0].length;
    return { tag: m[1], selfClose: m[2] === "/" };
  };
  const close = (tag: string) => {
    skip();
    const t = `</${tag}>`;
    if (!xml.startsWith(t, i.p)) throw new Error(`expected ${t}`);
    i.p += t.length;
  };
  const text = (tag: string) => {
    const end = xml.indexOf(`</${tag}>`, i.p);
    const s = xml.slice(i.p, end);
    i.p = end + tag.length + 3;
    return s
      .replace(/&#(x[0-9a-f]+|\d+);/gi, (_m, n: string) => String.fromCodePoint(n[0].toLowerCase() === "x" ? parseInt(n.slice(1), 16) : Number(n)))
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'")
      .replace(/&amp;/g, "&");
  };
  const v = open(); // <value>
  skip();
  if (xml.startsWith("</value>", i.p)) {
    i.p += 8;
    return "";
  }
  if (xml[i.p] !== "<") {
    const s = text("value");
    return s;
  }
  const t = open();
  let out: unknown;
  if (t.selfClose) out = null;
  else if (t.tag === "string") out = text("string");
  else if (t.tag === "int" || t.tag === "i4" || t.tag === "i8") out = parseInt(text(t.tag), 10);
  else if (t.tag === "double") out = parseFloat(text("double"));
  else if (t.tag === "boolean") out = text("boolean").trim() === "1";
  else if (t.tag === "base64") out = Buffer.from(text("base64"), "base64");
  else if (t.tag === "dateTime.iso8601") out = text("dateTime.iso8601");
  else if (t.tag === "nil") out = null;
  else if (t.tag === "array") {
    const arr: unknown[] = [];
    const data = open(); // <data>, an empty list may come as <data/>
    skip();
    while (xml.startsWith("<value", i.p)) {
      arr.push(parseValue(xml, i));
      skip();
    }
    if (!data.selfClose) close("data");
    close("array");
    out = arr;
  } else if (t.tag === "struct") {
    const obj: Record<string, unknown> = {};
    skip();
    while (xml.startsWith("<member>", i.p)) {
      i.p += 8;
      skip();
      i.p += 6; // <name>
      const name = text("name");
      obj[name] = parseValue(xml, i);
      close("member");
      skip();
    }
    close("struct");
    out = obj;
  } else throw new Error("unsupported XML-RPC type " + t.tag);
  if (!["string", "int", "i4", "i8", "double", "boolean", "base64", "dateTime.iso8601"].includes(t.tag) || t.selfClose) {
    /* compound types already consumed their close tag */
  }
  close(v.tag);
  return out;
}

export function parseResponse(xml: string): unknown {
  const fault = xml.includes("<fault>");
  const start = xml.indexOf("<value>");
  if (start < 0) throw new Error("Empty XML-RPC response");
  const val = parseValue(xml, { p: start });
  if (fault) {
    const f = val as { faultCode?: number; faultString?: string };
    throw new Error(`XML-RPC fault ${f.faultCode}: ${f.faultString}`);
  }
  return val;
}

export async function call(url: string, method: string, params: RpcValue[]): Promise<unknown> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "text/xml; charset=utf-8" },
    body: buildCall(method, params),
    signal: AbortSignal.timeout(90_000),
  });
  if (!res.ok) throw new Error(`${method}: HTTP ${res.status}`);
  return parseResponse(await res.text());
}
