import type { ReactNode } from "react";

/* Line drawings for the six selling steps, in the order of sell.step in lib/texts.ts. Gold lines carry the subject,
   the lighter class "s" its surroundings, class "f" is a solid gold accent. */
const ART: ReactNode[] = [
  // visit and estimate: a house with a price tag
  <>
    <path className="s" d="M24 122h192M40 122V96m0 0c-9 0-13-7-13-15s6-17 13-17 13 9 13 17-4 15-13 15Z" />
    <path d="M70 66 116 30l46 36M80 59v63h72V59M106 122V94h20v28" />
    <path className="s" d="M90 74h14v12H90zM128 74h14v12h-14z" />
    <path d="M168 78h34l12 13-12 13h-34a4 4 0 0 1-4-4V82a4 4 0 0 1 4-4Z" fill="#0b0b0b" />
    <circle className="f" cx="203" cy="91" r="2.5" />
    <path d="M173 87h20M173 95h13" />
  </>,
  // preparation: checked documents and a paint roller
  <>
    <path className="s" d="M24 122h192M64 30h60l18 18v74" />
    <path d="M52 40h54l20 20v62H52zM106 40v20h20" />
    <path d="m63 75 4 4 8-9M63 92l4 4 8-9M63 109l4 4 8-9" />
    <path className="s" d="M84 76h30M84 93h30M84 110h22" />
    <path d="M160 36h42a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4h-42a4 4 0 0 1-4-4V40a4 4 0 0 1 4-4ZM206 45h8v20h-33v14" />
    <path className="f" d="M177 79h8v30a4 4 0 0 1-8 0z" />
  </>,
  // photo, video, drone: a drone above a camera
  <>
    <path className="s" d="M24 122h192" />
    <path className="s" d="M150 62l-14 26M176 62l14 26" strokeDasharray="4 5" />
    <path d="M36 66h18l7-11h26l7 11h18a5 5 0 0 1 5 5v42a5 5 0 0 1-5 5H36a5 5 0 0 1-5-5V71a5 5 0 0 1 5-5Z" />
    <circle cx="74" cy="91" r="18" />
    <circle className="s" cx="74" cy="91" r="9" />
    <circle className="f" cx="104" cy="77" r="2.5" />
    <path d="M150 38h26a6 6 0 0 1 6 6v4a6 6 0 0 1-6 6h-26a6 6 0 0 1-6-6v-4a6 6 0 0 1 6-6ZM144 44l-16-8M182 44l16-8M128 36v-6M198 36v-6M114 30h28M184 30h28" />
    <circle className="f" cx="163" cy="55" r="4" />
    <path className="s" d="M145 122v-16l18-13 18 13v16M158 122v-9h10v9" />
  </>,
  // advertising: the listing on a screen and on a phone
  <>
    <path className="s" d="M24 122h192M88 104v18M118 104v18" />
    <path d="M38 28h130a5 5 0 0 1 5 5v66a5 5 0 0 1-5 5H38a5 5 0 0 1-5-5V33a5 5 0 0 1 5-5ZM33 42h140" />
    <path className="s" d="M112 54h40M112 64h48M112 74h30" />
    <path d="M46 54h54v38H46zM54 92V77l12-9 12 9v15" />
    <path className="f" d="M112 83h28v9h-28z" />
    <path d="M168 58h34a5 5 0 0 1 5 5v54a5 5 0 0 1-5 5h-34a5 5 0 0 1-5-5V63a5 5 0 0 1 5-5Z" fill="#0b0b0b" />
    <path className="s" d="M171 68h28v20h-28zM171 96h28M171 103h18" />
    <path className="f" d="M185 116c-5-3-6-5-6-7a3 3 0 0 1 6-1 3 3 0 0 1 6 1c0 2-1 4-6 7Z" />
  </>,
  // viewings and negotiation: two people talking by an open door
  <>
    <path className="s" d="M24 122h192M34 122V38h42v84" />
    <path d="M34 38 62 48v84L34 122M54 88v7" />
    <circle cx="112" cy="68" r="10" />
    <path d="M94 122v-20a14 14 0 0 1 14-14h8a14 14 0 0 1 14 14v20" />
    <circle cx="176" cy="68" r="10" />
    <path d="M158 122v-20a14 14 0 0 1 14-14h8a14 14 0 0 1 14 14v20" />
    <path d="M120 26h28a5 5 0 0 1 5 5v13a5 5 0 0 1-5 5h-17l-8 7v-7h-3a5 5 0 0 1-5-5V31a5 5 0 0 1 5-5Z" />
    <path className="s" d="M124 34h20M124 41h12" />
    <path className="s" d="M170 32h28a5 5 0 0 1 5 5v8a5 5 0 0 1-5 5h-3v7l-8-7h-17a5 5 0 0 1-5-5v-8a5 5 0 0 1 5-5Z" />
    <path className="f" d="M130 106h28v3h-28z" />
  </>,
  // contracts and handover: a signed contract and the keys
  <>
    <path className="s" d="M24 122h192" />
    <path d="M48 26h70a4 4 0 0 1 4 4v88a4 4 0 0 1-4 4H48a4 4 0 0 1-4-4V30a4 4 0 0 1 4-4Z" />
    <path className="s" d="M57 42h34M57 54h52M57 64h52M57 74h40" />
    <path d="M57 105c6-12 11-12 10-3s6 5 9-1 6-3 7 1 8 1 12-1" />
    <path d="m100 92 30-30 8 8-30 30-11 3z" fill="#0b0b0b" />
    <circle cx="172" cy="56" r="17" />
    <circle className="f" cx="172" cy="50" r="4" />
    <path d="M168 73v41l6 6 6-6v-6l-5-4 5-5v-5l-5-4V73" />
    <path className="s" d="M185 67l19 32 7-1 1-7-4-3 1-6-6-2-9-19" />
  </>,
];

export function StepArt({ step }: { step: number }) {
  return (
    <svg className="step-art" viewBox="0 0 240 144" aria-hidden="true">
      {ART[step]}
    </svg>
  );
}
