"use client";

import { AlertTriangle, Check, FileSearch, FileText, Loader2, PenTool, ShieldCheck } from "lucide-react";
import type { AgentId, AgentTrace } from "@/lib/types";

interface AgentPipelineBarProps {
  traces: AgentTrace[];
  isRunning: boolean;
}

const AGENTS_META: { id: AgentId; nom: string }[] = [
  { id: "analyseur", nom: "Analyseur" },
  { id: "verificateur", nom: "Vérificateur" },
  { id: "redacteur", nom: "Rédacteur" },
  { id: "synthetiseur", nom: "Synthétiseur" },
];

function AgentIcon({ id }: { id: AgentId }) {
  const cls = "h-3.5 w-3.5 text-neutral-500";
  switch (id) {
    case "analyseur":
      return <FileSearch className={cls} aria-hidden="true" />;
    case "verificateur":
      return <ShieldCheck className={cls} aria-hidden="true" />;
    case "redacteur":
      return <PenTool className={cls} aria-hidden="true" />;
    case "synthetiseur":
      return <FileText className={cls} aria-hidden="true" />;
  }
}

export function AgentPipelineBar({ traces, isRunning }: AgentPipelineBarProps) {
  const byId = new Map(traces.map((t) => [t.agent, t]));

  return (
    <div
      aria-label="Statut des 4 agents IA"
      className="grid grid-cols-2 gap-1.5 sm:grid-cols-4"
    >
      {AGENTS_META.map((meta) => {
        const trace = byId.get(meta.id);
        const isWarn = trace?.statut === "avertissement";
        const isDone = Boolean(trace);

        return (
          <div
            key={meta.id}
            title={trace?.resume ?? meta.nom}
            className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-xs transition-colors ${
              isRunning
                ? "border-neutral-300 bg-neutral-50 text-neutral-700"
                : isWarn
                  ? "border-amber-200/80 bg-amber-50/50 text-neutral-900"
                  : isDone
                    ? "border-neutral-200 bg-white text-neutral-900"
                    : "border-neutral-200/70 bg-neutral-50/50 text-neutral-500"
            }`}
          >
            <span className="flex items-center gap-1.5 truncate font-medium">
              <AgentIcon id={meta.id} />
              <span className="truncate">{meta.nom}</span>
            </span>

            {isRunning ? (
              <Loader2 className="h-3 w-3 shrink-0 animate-spin text-neutral-500" aria-hidden="true" />
            ) : isDone ? (
              <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[10px] text-neutral-500">
                {isWarn ? (
                  <AlertTriangle className="h-3 w-3 text-amber-600" aria-hidden="true" />
                ) : (
                  <Check className="h-3 w-3 text-emerald-600" aria-hidden="true" />
                )}
                {(trace!.dureeMs / 1000).toFixed(1)}s
              </span>
            ) : (
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-neutral-300" aria-hidden="true" />
            )}
          </div>
        );
      })}
    </div>
  );
}
