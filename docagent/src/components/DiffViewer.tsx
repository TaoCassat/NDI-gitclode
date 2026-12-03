"use client";

import { diffWords } from "diff";
import { Check, CheckCheck, RotateCcw, X } from "lucide-react";
import { useMemo } from "react";
import type { EditProposal } from "@/lib/types";

interface DiffViewerProps {
  original: string;
  improved: string;
  proposals: EditProposal[];
  appliedIds: Set<string>;
  rejectedIds: Set<string>;
  onAcceptAll: () => void;
  onRejectAll: () => void;
  onApplyProposal: (proposal: EditProposal) => void;
  onRejectProposal: (id: string) => void;
}

const CATEGORIE_LABEL: Record<EditProposal["categorie"], string> = {
  correction: "Correction",
  reformulation: "Reformulation",
  simplification: "Simplification",
  coherence: "Cohérence",
  enrichissement: "Enrichissement",
};

export function DiffViewer({
  original,
  improved,
  proposals,
  appliedIds,
  rejectedIds,
  onAcceptAll,
  onRejectAll,
  onApplyProposal,
  onRejectProposal,
}: DiffViewerProps) {
  const parts = useMemo(() => diffWords(original, improved), [original, improved]);
  const hasChanges = original.trim() !== improved.trim();

  return (
    <div className="space-y-4">
      {/* Barre d'action minimaliste */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs text-neutral-500">
          <span className="font-medium text-neutral-900">Aperçu avant validation</span>
          <span className="rounded bg-emerald-50 px-1.5 py-0.5 font-mono text-[11px] text-emerald-700">
            +ajout
          </span>
          <span className="rounded bg-rose-50 px-1.5 py-0.5 font-mono text-[11px] text-rose-700 line-through">
            -retrait
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onRejectAll}
            disabled={!hasChanges}
            className="inline-flex items-center gap-1 rounded-md border border-neutral-200 bg-white px-2.5 py-1 text-xs font-medium text-neutral-700 transition hover:bg-neutral-50 disabled:opacity-40"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            Ignorer
          </button>
          <button
            type="button"
            onClick={onAcceptAll}
            disabled={!hasChanges}
            className="inline-flex items-center gap-1 rounded-md bg-neutral-900 px-2.5 py-1 text-xs font-medium text-white transition hover:bg-neutral-800 disabled:opacity-40"
          >
            <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Tout appliquer
          </button>
        </div>
      </div>

      {/* Bloc Diff */}
      <div
        aria-label="Comparaison des modifications proposées"
        className="max-h-64 overflow-y-auto rounded-xl border border-neutral-200/90 bg-[#fbfbfa] p-4 text-[13px] leading-relaxed text-neutral-800 whitespace-pre-wrap"
      >
        {!hasChanges ? (
          <p className="text-neutral-500">Le document est déjà à jour avec la version proposée.</p>
        ) : (
          parts.map((part, idx) => {
            if (part.added) {
              return (
                <ins
                  key={idx}
                  className="rounded-xs bg-emerald-100/90 px-0.5 text-emerald-950 no-underline"
                >
                  {part.value}
                </ins>
              );
            }
            if (part.removed) {
              return (
                <del
                  key={idx}
                  className="rounded-xs bg-rose-100/80 px-0.5 text-rose-900 line-through"
                >
                  {part.value}
                </del>
              );
            }
            return <span key={idx}>{part.value}</span>;
          })
        )}
      </div>

      {/* Propositions atomiques */}
      {proposals.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-medium uppercase tracking-wider text-neutral-500">
              Propositions ciblées ({proposals.length})
            </h3>
          </div>

          <ul className="space-y-2">
            {proposals.map((prop) => {
              const isApplied = appliedIds.has(prop.id);
              const isRejected = rejectedIds.has(prop.id);
              return (
                <li
                  key={prop.id}
                  className={`rounded-xl border p-3 text-xs transition-colors ${
                    isApplied
                      ? "border-emerald-200 bg-emerald-50/40"
                      : isRejected
                        ? "border-neutral-200/60 bg-neutral-50/60 opacity-55"
                        : "border-neutral-200 bg-white hover:border-neutral-300"
                  }`}
                >
                  <div className="mb-1.5 flex items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-1.5">
                        <span className="rounded border border-neutral-200 bg-neutral-50 px-1.5 py-0.5 text-[10px] font-medium text-neutral-600">
                          {CATEGORIE_LABEL[prop.categorie] || prop.categorie}
                        </span>
                        <span className="font-semibold text-neutral-900">{prop.titre}</span>
                      </div>
                      <p className="text-[11px] text-neutral-500">{prop.justification}</p>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      {isApplied ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-emerald-100/70 px-2 py-0.5 text-[11px] font-medium text-emerald-800">
                          <Check className="h-3 w-3" aria-hidden="true" />
                          Appliquée
                        </span>
                      ) : isRejected ? (
                        <span className="text-[11px] text-neutral-400">Ignorée</span>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => onApplyProposal(prop)}
                            title="Valider cette modification"
                            className="inline-flex items-center gap-1 rounded-md bg-neutral-900 px-2 py-1 text-[11px] font-medium text-white hover:bg-neutral-800"
                          >
                            <Check className="h-3 w-3" aria-hidden="true" />
                            Valider
                          </button>
                          <button
                            type="button"
                            onClick={() => onRejectProposal(prop.id)}
                            title="Ignorer cette modification"
                            className="inline-flex items-center justify-center rounded-md border border-neutral-200 p-1 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900"
                            aria-label="Ignorer cette proposition"
                          >
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
                    <div className="rounded-lg border border-rose-100 bg-rose-50/40 px-2.5 py-1.5 text-[11px] text-rose-950">
                      <span className="mb-0.5 block font-mono text-[10px] text-rose-600">Avant</span>
                      <span className="whitespace-pre-wrap">{prop.original}</span>
                    </div>
                    <div className="rounded-lg border border-emerald-100 bg-emerald-50/40 px-2.5 py-1.5 text-[11px] text-emerald-950">
                      <span className="mb-0.5 block font-mono text-[10px] text-emerald-700">Après</span>
                      <span className="whitespace-pre-wrap">{prop.propose}</span>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
