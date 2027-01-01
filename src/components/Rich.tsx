import type { ReactNode } from "react";
import { t } from "@/lib/texts";

/* Draws the small markup of the editable texts: *gold*, **bold**, [link](address). Anything else stays plain text. */

const MARK = /\*\*([^*]+)\*\*|\*([^*]+)\*|\[([^\]]+)\]\((https:\/\/[^\s)]+|\/[^\s)]*)\)/g;

export function rich(s: string): ReactNode[] {
  const out: ReactNode[] = [];
  let at = 0;
  for (const m of s.matchAll(MARK)) {
    if (m.index > at) out.push(s.slice(at, m.index));
    if (m[1]) out.push(<strong key={m.index}>{m[1]}</strong>);
    else if (m[2]) out.push(<em key={m.index}>{m[2]}</em>);
    else {
      const out_ = m[4].startsWith("https:");
      out.push(
        <a key={m.index} href={m[4]} {...(out_ ? { target: "_blank", rel: "noopener" } : {})}>
          {m[3]}
        </a>,
      );
    }
    at = m.index + m[0].length;
  }
  if (at < s.length) out.push(s.slice(at));
  return out;
}

export const Rich = ({ k }: { k: string }) => <>{rich(t(k))}</>;
