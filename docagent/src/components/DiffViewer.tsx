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

const CATEGORIE_STYLES: Record<EditProposal["categorie"], string> = {
  correction: "bg-blue-50 text-blue-800 border-blue-200",
  reformulation: "bg-indigo-50 text-indigo-800 border-indigo-200",
  simplification: "bg-emerald-50 text-emerald-800 border-emerald-200",
  coherence: "bg-amber-50 text-amber-900 border-amber-200",
  enrichissement: "bg-purple-50 text-purple-800 border-purple-200",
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
    <div className="space-y-5">
      {/* Barre de validation globale */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-zinc-50 p-3">
        <div className="text-sm text-zinc-700">
          <span className="font-semibold text-zinc-900">Aperçu avant validation</span>
          <span className="ml-2 text-xs text-zinc-500">
            <span className="inline-block rounded bg-emerald-100 px-1.5 py-0.5 text-emerald-900">
              + ajouté
            </span>{" "}
            <span className="inline-block rounded bg-rose-100 px-1.5 py-0.5 text-rose-900 line-through">
              - supprimé
            </span>
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onAcceptAll}
            disabled={!hasChanges}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-40"
          >
            <CheckCheck className="h-4 w-4" aria-hidden="true" />
            Tout accepter
          </button>
          <button
            type="button"
            onClick={onRejectAll}
            disabled={!hasChanges}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 disabled:opacity-40"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Tout ignorer
          </button>
        </div>
      </div>

      {/* Vue Diff complète */}
      <div
        aria-label="Comparaison des modifications proposées"
        className="max-h-72 overflow-y-auto rounded-xl border border-zinc-200 bg-white p-4 font-sans text-sm leading-relaxed whitespace-pre-wrap"
      >
        {!hasChanges ? (
          <p className="text-zinc-500">Aucune différence détectée : le document est déjà à jour.</p>
        ) : (
          parts.map((part, idx) => {
            if (part.added) {
              return (
                <ins
                  key={idx}
                  className="rounded bg-emerald-100 px-0.5 text-emerald-950 no-underline"
                >
                  {part.value}
                </ins>
              );
            }
            if (part.removed) {
              return (
                <del key={idx} className="rounded bg-rose-100 px-0.5 text-rose-900 line-through">
                  {part.value}
                </del>
              );
            }
            return <span key={idx}>{part.value}</span>;
          })
        )}
      </div>

      {/* Propositions ciblées individuelles */}
      {proposals.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-zinc-900">
            Modifications ciblées ({proposals.length})
          </h3>
          <ul className="space-y-3">
            {proposals.map((prop) => {
              const isApplied = appliedIds.has(prop.id);
              const isRejected = rejectedIds.has(prop.id);
              return (
                <li
                  key={prop.id}
                  className={`rounded-xl border p-3.5 text-sm ${
                    isApplied
                      ? "border-emerald-300 bg-emerald-50/50"
                      : isRejected
                        ? "border-zinc-200 bg-zinc-50 opacity-60"
                        : "border-zinc-200 bg-white"
                  }`}
                >
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full border px-2 py-0.5 text-xs font-medium ${
                          CATEGORIE_STYLES[prop.categorie] || CATEGORIE_STYLES.correction
                        }`}
                      >
                        {prop.categorie}
                      </span>
                      <span className="font-semibold text-zinc-900">{prop.titre}</span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {isApplied ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          Appliquée
                        </span>
                      ) : isRejected ? (
                        <span className="text-xs font-medium text-zinc-500">Ignorée</span>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => onApplyProposal(prop)}
                            className="inline-flex items-center gap-1 rounded-md bg-emerald-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-800"
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            Valider
                          </button>
                          <button
                            type="button"
                            onClick={() => onRejectProposal(prop.id)}
                            className="inline-flex items-center gap-1 rounded-md border border-zinc-300 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-100"
                          >
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                            Ignorer
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  <p className="mb-2 text-xs text-zinc-600">{prop.justification}</p>

                  <div className="grid gap-2 sm:grid-cols-2">
                    <div className="rounded-lg bg-rose-50/80 p-2 text-xs text-rose-950">
                      <div className="mb-0.5 font-semibold text-rose-800">Avant</div>
                      <div className="whitespace-pre-wrap">{prop.original}</div>
                    </div>
                    <div className="rounded-lg bg-emerald-50/80 p-2 text-xs text-emerald-950">
                      <div className="mb-0.5 font-semibold text-emerald-800">Après</div>
                      <div className="whitespace-pre-wrap">{prop.propose}</div>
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
