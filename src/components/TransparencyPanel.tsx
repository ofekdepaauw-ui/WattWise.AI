"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, Cpu, ExternalLink, Globe, ShieldCheck } from "lucide-react";

interface TransparencyPanelProps {
  mode: "live" | "demo";
  modelsUsed: string[];
  tavilySources: string[];
  highContrast: boolean;
}

function parseSource(source: string): { title: string; url: string | null } {
  const match = source.match(/^(.*?)\s*\((https?:\/\/[^)]+)\)\s*$/);
  if (match) {
    return { title: match[1] || match[2], url: match[2] };
  }
  return { title: source, url: null };
}

export default function TransparencyPanel({
  mode,
  modelsUsed,
  tavilySources,
  highContrast,
}: TransparencyPanelProps) {
  const [open, setOpen] = useState(true);

  const cardClass = highContrast
    ? "border-yellow-400 bg-zinc-950 text-white"
    : "border-slate-200/80 bg-white/90 text-slate-900 shadow-sm backdrop-blur";

  return (
    <section className={`rounded-2xl border p-6 ${cardClass}`}>
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between text-left"
      >
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white">
            <Cpu className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-lg font-extrabold leading-tight">
              Sources &amp; Model Transparency
            </h3>
            <p className="text-xs opacity-65">
              Live Tavily citations + exact Nebius Token Factory models &amp; est. cost
            </p>
          </div>
        </div>
        {open ? <ChevronUp className="h-5 w-5 opacity-70" /> : <ChevronDown className="h-5 w-5 opacity-70" />}
      </button>

      {open && (
        <div className="mt-5 grid gap-6 md:grid-cols-2">
          {/* Tavily Citations */}
          <div>
            <div className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-600">
              <Globe className="h-3.5 w-3.5" />
              Tavily Rate Sources
            </div>
            <ul className="space-y-2 text-sm">
              {tavilySources.map((src) => {
                const { title, url } = parseSource(src);
                return (
                  <li
                    key={src}
                    className={`rounded-xl border px-3.5 py-2.5 ${
                      highContrast ? "border-zinc-700" : "border-slate-100 bg-slate-50"
                    }`}
                  >
                    {url ? (
                      <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between gap-2 font-medium text-emerald-700 hover:underline"
                      >
                        <span className="truncate">{title}</span>
                        <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                      </a>
                    ) : (
                      <span>{title}</span>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Nebius Token Factory Breakdown */}
          <div>
            <div className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sky-600">
              <ShieldCheck className="h-3.5 w-3.5" />
              AI Stack &amp; Credit Cost
            </div>
            <ul className="space-y-2 text-sm">
              {modelsUsed.map((m) => (
                <li
                  key={m}
                  className={`rounded-xl border px-3.5 py-2 font-mono text-xs ${
                    highContrast ? "border-zinc-700" : "border-slate-100 bg-slate-50"
                  }`}
                >
                  {m}
                </li>
              ))}
            </ul>
            <div className="mt-3 flex flex-wrap gap-2 text-[11px] font-semibold">
              <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-emerald-800">
                Mode: {mode === "live" ? "Live Nebius API" : "Smart Demo"}
              </span>
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-800">
                Est. cost: ~$0.0028 / audit
              </span>
              <span className="rounded-full bg-sky-100 px-2.5 py-1 text-sky-800">
                Host: Nebius Token Factory
              </span>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}