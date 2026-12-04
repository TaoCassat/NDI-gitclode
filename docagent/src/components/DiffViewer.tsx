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
      {/* Barre d'action éditoriale */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs text-[#555555]">
          <span className="font-serif text-sm italic text-[#1b1b1b]">Aperçu avant validation</span>
          <span className="rounded-[2px] border border-[#1f5f3f]/25 bg-[#eef7f1] px-1.5 py-0.5 font-mono text-[11px] text-[#1f5f3f]">
            +ajout
          </span>
          <span className="rounded-[2px] border border-[#b3261e]/25 bg-[#fdf2f1] px-1.5 py-0.5 font-mono text-[11px] text-[#b3261e] line-through">
            -retrait
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onRejectAll}
            disabled={!hasChanges}
            className="inline-flex items-center gap-1 rounded-[2px] border border-[#d8d4cc] bg-white px-2.5 py-1 text-xs font-medium text-[#1b1b1b] transition hover:border-[#1b1b1b] hover:bg-[#f3f1ed] disabled:opacity-40"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            Ignorer
          </button>
          <button
            type="button"
            onClick={onAcceptAll}
            disabled={!hasChanges}
            className="inline-flex items-center gap-1 rounded-[2px] border border-[#1b1b1b] bg-[#1b1b1b] px-2.5 py-1 text-xs font-medium text-[#faf8f4] transition hover:bg-white hover:text-[#1b1b1b] disabled:opacity-40"
          >
            <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Tout appliquer
          </button>
        </div>
      </div>

      {/* Bloc Diff */}
      <div
        aria-label="Comparaison des modifications proposées"
        className="max-h-64 overflow-y-auto rounded-[2px] border border-[#d8d4cc] bg-[#fffcf8] p-4 text-[13px] leading-relaxed text-[#1b1b1b] whitespace-pre-wrap"
      >
        {!hasChanges ? (
          <p className="text-[#555555]">Le document est déjà à jour avec la version proposée.</p>
        ) : (
          parts.map((part, idx) => {
            if (part.added) {
              return (
                <ins
                  key={idx}
                  className="rounded-[2px] bg-[#e1f3e8] px-0.5 text-[#13422a] no-underline"
                >
                  {part.value}
                </ins>
              );
            }
            if (part.removed) {
              return (
                <del
                  key={idx}
                  className="rounded-[2px] bg-[#fbe5e3] px-0.5 text-[#8c1d18] line-through"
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
            <h3 className="font-serif text-xs uppercase tracking-[0.14em] text-[#555555]">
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
                  className={`rounded-[2px] border p-3 text-xs transition-colors ${
                    isApplied
                      ? "border-[#1f5f3f]/40 bg-[#eef7f1]/70"
                      : isRejected
                        ? "border-[#d8d4cc]/70 bg-[#f3f1ed]/70 opacity-60"
                        : "border-[#d8d4cc] bg-white hover:border-[#1b1b1b]/50"
                  }`}
                >
                  <div className="mb-1.5 flex items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-1.5">
                        <span className="rounded-[2px] border border-[#d8d4cc] bg-[#faf8f4] px-1.5 py-0.5 font-serif text-[10px] uppercase tracking-[0.1em] text-[#555555]">
                          {CATEGORIE_LABEL[prop.categorie] || prop.categorie}
                        </span>
                        <span className="font-semibold text-[#1b1b1b]">{prop.titre}</span>
                      </div>
                      <p className="text-[11px] text-[#555555]">{prop.justification}</p>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      {isApplied ? (
                        <span className="inline-flex items-center gap-1 rounded-[2px] border border-[#1f5f3f]/30 bg-[#eef7f1] px-2 py-0.5 text-[11px] font-medium text-[#1f5f3f]">
                          <Check className="h-3 w-3" aria-hidden="true" />
                          Appliquée
                        </span>
                      ) : isRejected ? (
                        <span className="text-[11px] text-[#555555]">Ignorée</span>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => onApplyProposal(prop)}
                            title="Valider cette modification"
                            className="inline-flex items-center gap-1 rounded-[2px] border border-[#1b1b1b] bg-[#1b1b1b] px-2 py-1 text-[11px] font-medium text-[#faf8f4] transition hover:bg-white hover:text-[#1b1b1b]"
                          >
                            <Check className="h-3 w-3" aria-hidden="true" />
                            Valider
                          </button>
                          <button
                            type="button"
                            onClick={() => onRejectProposal(prop.id)}
                            title="Ignorer cette modification"
                            className="inline-flex items-center justify-center rounded-[2px] border border-[#d8d4cc] bg-white p-1 text-[#555555] transition hover:border-[#1b1b1b] hover:bg-[#f3f1ed] hover:text-[#1b1b1b]"
                            aria-label="Ignorer cette proposition"
                          >
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
                    <div className="rounded-[2px] border border-[#b3261e]/20 bg-[#fdf2f1]/70 px-2.5 py-1.5 text-[11px] text-[#5f1512]">
                      <span className="mb-0.5 block font-mono text-[10px] uppercase text-[#b3261e]">
                        Avant
                      </span>
                      <span className="whitespace-pre-wrap">{prop.original}</span>
                    </div>
                    <div className="rounded-[2px] border border-[#1f5f3f]/20 bg-[#eef7f1]/70 px-2.5 py-1.5 text-[11px] text-[#13422a]">
                      <span className="mb-0.5 block font-mono text-[10px] uppercase text-[#1f5f3f]">
                        Après
                      </span>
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
