"use client";

import { useRef, useState } from "react";
import { IconDown, IconTrash, IconUp } from "@/components/icons";
import { isPdf, matterportEmbed, matterportId, matterportUrl, videoSource } from "@/lib/media";

type Item = { url: string; alt?: string | null };

function moveIn<T>(list: T[], i: number, d: number) {
  const j = i + d;
  if (j < 0 || j >= list.length) return list;
  const next = [...list];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}

/* ---------- floor plans ---------- */

export function PlansField({ initial }: { initial: Item[] }) {
  const [plans, setPlans] = useState<Item[]>(initial);
  const [pending, setPending] = useState<string[]>([]);
  return (
    <fieldset className="adm-card">
      <legend>Půdorysy</legend>
      <p className="adm-hint">Obrázek (JPG, PNG) nebo PDF od architekta. Na webu se zobrazí v samostatné sekci, ne mezi fotkami.</p>
      <input type="hidden" name="plans" value={JSON.stringify(plans)} />
      {plans.length ? (
        <ul className="adm-photos adm-plans">
          {plans.map((p, i) => (
            <li key={p.url}>
              {isPdf(p.url) ? (
                <a className="adm-pdf" href={p.url} target="_blank" rel="noopener">
                  PDF
                  <small>Půdorys {i + 1}</small>
                </a>
              ) : (
                <img src={p.url} alt="" />
              )}
              <div className="adm-photo-tools">
                <span className="tnum">{i + 1}</span>
                <button type="button" className="icon-btn" onClick={() => setPlans((l) => moveIn(l, i, -1))} aria-label="Posunout dopředu" disabled={i === 0}>
                  <IconUp />
                </button>
                <button type="button" className="icon-btn" onClick={() => setPlans((l) => moveIn(l, i, 1))} aria-label="Posunout dozadu" disabled={i === plans.length - 1}>
                  <IconDown />
                </button>
                <button type="button" className="icon-btn" onClick={() => setPlans((l) => l.filter((_, j) => j !== i))} aria-label="Odebrat půdorys">
                  <IconTrash />
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
      <label className="adm-drop">
        <input
          type="file"
          name="plan_files"
          accept="image/*,application/pdf,.pdf"
          multiple
          onChange={(e) => setPending(Array.from(e.target.files ?? []).map((f) => f.name))}
        />
        <span>{pending.length ? `Připraveno k nahrání: ${pending.join(", ")}` : "Přidat půdorys: klikněte nebo sem přetáhněte obrázek či PDF"}</span>
      </label>
    </fieldset>
  );
}

/* ---------- video ---------- */

const mb = (n: number) => `${(n / 1024 / 1024).toFixed(n > 100 * 1024 * 1024 ? 0 : 1)} MB`;

type Orientation = "landscape" | "portrait";

/** Reads the frame size locally, before the upload starts, so the right shape is preselected. */
function detectOrientation(f: File, done: (o: Orientation) => void) {
  const probe = document.createElement("video");
  probe.preload = "metadata";
  probe.muted = true;
  const src = URL.createObjectURL(f);
  probe.onloadedmetadata = () => {
    if (probe.videoWidth && probe.videoHeight) done(probe.videoHeight > probe.videoWidth ? "portrait" : "landscape");
    URL.revokeObjectURL(src);
  };
  probe.onerror = () => URL.revokeObjectURL(src);
  probe.src = src;
}

export function VideoField({ url, file, orientation }: { url?: string | null; file?: string | null; orientation?: Orientation | null }) {
  const [videoFile, setVideoFile] = useState(file ?? "");
  const [link, setLink] = useState(url ?? "");
  const [shape, setShape] = useState<Orientation>(orientation ?? "landscape");
  const [detected, setDetected] = useState<Orientation | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const xhr = useRef<XMLHttpRequest | null>(null);
  const src = videoSource(link);

  function upload(f: File) {
    setError(null);
    if (!/^video\/(mp4|webm|quicktime)$/.test(f.type)) return setError("Nahrajte video ve formátu MP4, MOV nebo WebM.");
    detectOrientation(f, (o) => {
      setShape(o);
      setDetected(o);
    });
    const req = new XMLHttpRequest();
    xhr.current = req;
    req.open("POST", "/admin/nahrat-video");
    req.setRequestHeader("content-type", f.type);
    req.upload.onprogress = (e) => setProgress({ done: e.loaded, total: e.total || f.size });
    req.onload = () => {
      setProgress(null);
      try {
        const res = JSON.parse(req.responseText);
        if (req.status === 200 && res.url) setVideoFile(res.url);
        else setError(res.error ?? "Video se nepodařilo nahrát.");
      } catch {
        setError("Video se nepodařilo nahrát.");
      }
    };
    req.onerror = () => {
      setProgress(null);
      setError("Spojení se přerušilo. Zkuste to znovu.");
    };
    req.send(f);
  }

  return (
    <fieldset className="adm-card">
      <legend>Video</legend>
      <input type="hidden" name="video_file" value={videoFile} />
      <div className="adm-shape">
        <span className="adm-sub">Formát videa</span>
        <div className="adm-seg" role="radiogroup" aria-label="Formát videa">
          {(
            [
              ["landscape", "Na šířku", "16 : 9"],
              ["portrait", "Na výšku", "9 : 16"],
            ] as const
          ).map(([k, label, ratio]) => (
            <label key={k}>
              <input type="radio" name="video_orientation" value={k} checked={shape === k} onChange={() => setShape(k)} />
              <span>
                <i className="adm-shape-ico" data-shape={k} aria-hidden="true" />
                {label} <small className="tnum">{ratio}</small>
              </span>
            </label>
          ))}
        </div>
        {detected ? (
          <small className="adm-hint" data-ok="true">
            Podle nahraného souboru je video {detected === "portrait" ? "na výšku" : "na šířku"}. Pokud to nesedí, přepněte.
          </small>
        ) : (
          <small className="adm-hint">Na výšku je typicky video z mobilu nebo reels, na šířku klasická prohlídka.</small>
        )}
      </div>
      {progress ? <input type="hidden" name="video_uploading" value="1" /> : null}
      <div className="adm-grid2 adm-media2">
        <div className="adm-media-col">
          <span className="adm-sub">Nahrát soubor</span>
          {videoFile ? (
            <div className="adm-video" data-shape={shape}>
              <video src={videoFile} controls preload="metadata" />
              <button type="button" className="adm-x" onClick={() => setVideoFile("")}>
                Odebrat video
              </button>
            </div>
          ) : progress ? (
            <div className="adm-progress" role="status">
              <div>
                <span style={{ width: `${Math.round((progress.done / progress.total) * 100)}%` }} />
              </div>
              <small className="tnum">
                Nahrávám {mb(progress.done)} z {mb(progress.total)}. Nechte stránku otevřenou.
              </small>
              <button type="button" className="adm-x" onClick={() => (xhr.current?.abort(), setProgress(null))}>
                Zrušit
              </button>
            </div>
          ) : (
            <label className="adm-drop">
              <input type="file" accept="video/mp4,video/quicktime,video/webm" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
              <span>MP4, MOV nebo WebM do 2 GB. Klikněte nebo sem video přetáhněte.</span>
            </label>
          )}
          {error ? (
            <p className="form-msg" data-kind="error" role="alert">
              {error}
            </p>
          ) : null}
        </div>
        <div className="adm-media-col">
          <label className="field-l">
            <span className="adm-sub">Nebo odkaz (YouTube, Vimeo, Google Disk)</span>
            <input
              name="video_url"
              type="url"
              value={link}
              onChange={(e) => {
                setLink(e.target.value);
                // YouTube Shorts are always vertical
                if (!videoFile && /youtube\.com\/shorts\//i.test(e.target.value)) {
                  setShape("portrait");
                  setDetected("portrait");
                }
              }}
              placeholder="https://www.youtube.com/watch?v=…"
            />
          </label>
          {src ? (
            <small className="adm-hint" data-ok={src.kind !== "link" ? "true" : undefined}>
              {src.kind === "youtube"
                ? "YouTube video poznáno, na webu se přehraje přímo na stránce."
                : src.kind === "vimeo"
                  ? "Vimeo video poznáno, na webu se přehraje přímo na stránce."
                  : src.kind === "drive"
                    ? "Video z Google Disku poznáno. Musí být sdílené pro každého, kdo má odkaz. Samo se nespustí, to Google Disk nedovolí: pro automatické spuštění nahrajte soubor nebo použijte YouTube."
                    : "Tenhle odkaz se na webu zobrazí jako tlačítko, přehrát na stránce ho nejde."}
            </small>
          ) : null}
          <small className="adm-hint">Na portály (Sreality) se posílá odkaz na YouTube. Nahraný soubor se přehrává na našem webu.</small>
        </div>
      </div>
    </fieldset>
  );
}

/* ---------- Matterport ---------- */

export function MatterportField({ value }: { value?: string | null }) {
  const [v, setV] = useState(value ?? "");
  const [preview, setPreview] = useState(false);
  const id = matterportId(v);
  return (
    <fieldset className="adm-card">
      <legend>Matterport 3D prohlídka</legend>
      <label className="field-l">
        <span>Odkaz na prohlídku nebo ID modelu</span>
        <input
          name="tour_url"
          value={v}
          onChange={(e) => {
            setV(e.target.value);
            setPreview(false);
          }}
          placeholder="https://my.matterport.com/show/?m=…"
          autoComplete="off"
        />
        {v ? (
          <small className="adm-hint" data-ok={id ? "true" : undefined}>
            {id ? `Model ${id} poznán. Na webu se prohlídka otevře přímo u nemovitosti a odejde i na Sreality.` : "Tohle nevypadá jako odkaz na Matterport. Uloží se jako obecný odkaz na 3D prohlídku."}
          </small>
        ) : (
          <small className="adm-hint">V Matterportu zvolte Share a zkopírujte odkaz. Model musí být veřejný (Public nebo Unlisted).</small>
        )}
      </label>
      {id ? (
        preview ? (
          <div className="adm-mp">
            <iframe src={matterportEmbed(id)} title="Náhled Matterport prohlídky" allow="xr-spatial-tracking; fullscreen" allowFullScreen />
          </div>
        ) : (
          <div className="adm-inline">
            <button type="button" className="btn btn-line adm-sm" onClick={() => setPreview(true)}>
              Náhled prohlídky
            </button>
            <a className="link-arrow" href={matterportUrl(id)} target="_blank" rel="noopener">
              Otevřít v Matterportu
            </a>
          </div>
        )
      ) : null}
    </fieldset>
  );
}
