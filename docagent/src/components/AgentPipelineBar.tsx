"use client";

import { AlertTriangle, CheckCircle2, FileSearch, FileText, PenTool, ShieldCheck } from "lucide-react";
import type { AgentId, AgentTrace } from "@/lib/types";

interface AgentPipelineBarProps {
  traces: AgentTrace[];
  isRunning: boolean;
}

const AGENTS_META: { id: AgentId; nom: string; role: string }[] = [
  { id: "analyseur", nom: "1. Analyseur", role: "Structure & entités" },
  { id: "verificateur", nom: "2. Vérificateur", role: "API Musée & cohérence" },
  { id: "redacteur", nom: "3. Rédacteur", role: "Corrections & diff" },
  { id: "synthetiseur", nom: "4. Synthétiseur", role: "Synthèse & score" },
];

function AgentIcon({ id }: { id: AgentId }) {
  switch (id) {
    case "analyseur":
      return <FileSearch className="h-4 w-4" aria-hidden="true" />;
    case "verificateur":
      return <ShieldCheck className="h-4 w-4" aria-hidden="true" />;
    case "redacteur":
      return <PenTool className="h-4 w-4" aria-hidden="true" />;
    case "synthetiseur":
      return <FileText className="h-4 w-4" aria-hidden="true" />;
  }
}

export function AgentPipelineBar({ traces, isRunning }: AgentPipelineBarProps) {
  const byId = new Map(traces.map((t) => [t.agent, t]));

  return (
    <section aria-label="Pipeline multi-agents" className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
      {AGENTS_META.map((meta) => {
        const trace = byId.get(meta.id);
        const isWarn = trace?.statut === "avertissement";
        const isDone = Boolean(trace);

        return (
          <div
            key={meta.id}
            className={`rounded-xl border p-3 transition-colors ${
              isRunning
                ? "border-blue-300 bg-blue-50/60"
                : isWarn
                  ? "border-amber-300 bg-amber-50/70"
                  : isDone
                    ? "border-emerald-200 bg-white"
                    : "border-zinc-200 bg-white/80"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-900">
                <AgentIcon id={meta.id} />
                <span>{meta.nom}</span>
              </div>
              {isDone && (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-600">
                  {isWarn ? (
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                  )}
                  {(trace!.dureeMs / 1000).toFixed(1)}s
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-zinc-600 line-clamp-2">
              {isRunning
                ? "Traitement en cours…"
                : trace
                  ? trace.resume
                  : meta.role}
            </p>
          </div>
        );
      })}
    </section>
  );
}
