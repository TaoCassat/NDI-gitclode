"use client";

import {
  AlertCircle,
  AlertTriangle,
  ArrowUp,
  Check,
  Copy,
  Download,
  FileCode2,
  FileText,
  Info,
  Loader2,
  Pencil,
  Sparkles,
  Upload,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { exportHtmlReport, exportJson, exportMarkdown } from "@/lib/export";
import type {
  ChatTurn,
  DocAgentRunResult,
  DocumentIssue,
  EditProposal,
} from "@/lib/types";
import { AgentPipelineBar } from "./AgentPipelineBar";
import { DiffViewer } from "./DiffViewer";

type RunMode = "complet" | "correction" | "verification" | "synthese" | "simplification";
type EmbedTab = "diff" | "anomalies" | "synthese" | "exporter";

interface EmbedWidgetViewProps {
  documentText: string;
  setDocumentText: (v: string) => void;
  docTitle: string;
  instruction: string;
  setInstruction: (v: string) => void;
  isRunning: boolean;
  errorMsg: string | null;
  result: DocAgentRunResult | null;
  chatHistory: ChatTurn[];
  appliedProposalIds: Set<string>;
  rejectedProposalIds: Set<string>;
  copied: boolean;
  onRun: (mode: RunMode, customInstruction?: string) => void;
  onAcceptAll: () => void;
  onRejectAll: () => void;
  onApplyProposal: (p: EditProposal) => void;
  onRejectProposal: (id: string) => void;
  onCopy: () => void;
  onTriggerUpload: () => void;
  onLoadDemo: () => void;
}

const NATURE_DOT: Record<DocAgentRunResult["natureDetectee"], { label: string; dot: string }> = {
  historique: { label: "Historique", dot: "bg-emerald-500" },
  anticipation: { label: "Anticipation · Fiction", dot: "bg-violet-500" },
  mixte: { label: "Mixte (Réel + Fiction)", dot: "bg-amber-500" },
  indeterminee: { label: "À qualifier", dot: "bg-neutral-400" },
};

function SeverityBadge({ gravite }: { gravite: DocumentIssue["gravite"] }) {
  if (gravite === "critique") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-[11px] font-medium text-rose-800">
        <AlertCircle className="h-3 w-3" aria-hidden="true" />
        Critique
      </span>
    );
  }
  if (gravite === "moyenne") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-900">
        <AlertTriangle className="h-3 w-3" aria-hidden="true" />
        Attention
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-neutral-200 bg-neutral-100 px-1.5 py-0.5 text-[11px] font-medium text-neutral-700">
      <Info className="h-3 w-3" aria-hidden="true" />
      Info
    </span>
  );
}

export function EmbedWidgetView({
  documentText,
  setDocumentText,
  docTitle,
  instruction,
  setInstruction,
  isRunning,
  errorMsg,
  result,
  chatHistory,
  appliedProposalIds,
  rejectedProposalIds,
  copied,
  onRun,
  onAcceptAll,
  onRejectAll,
  onApplyProposal,
  onRejectProposal,
  onCopy,
  onTriggerUpload,
  onLoadDemo,
}: EmbedWidgetViewProps) {
  const [showEditor, setShowEditor] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<EmbedTab>("diff");

  // Auto-collapse editor when a result arrives so the response is front and center
  useEffect(() => {
    if (result) {
      setShowEditor(false);
    }
  }, [result]);

  const wordCount = useMemo(
    () => documentText.trim().split(/\s+/).filter(Boolean).length,
    [documentText],
  );

  const natureInfo = result ? NATURE_DOT[result.natureDetectee] : null;

  return (
    <div className="flex h-screen w-full flex-col overflow-hidden bg-white text-[#191919]">
      {/* 1. Compact top strip */}
      <header className="flex shrink-0 items-center justify-between gap-2 border-b border-neutral-200/80 bg-[#fbfbfa] px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <FileText className="h-3.5 w-3.5 shrink-0 text-neutral-500" aria-hidden="true" />
          <span className="truncate text-xs font-semibold text-neutral-900">{docTitle}</span>
          {natureInfo && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-neutral-200 bg-white px-2 py-0.5 text-[10px] font-medium text-neutral-700">
              <span className={`h-1.5 w-1.5 rounded-full ${natureInfo.dot}`} aria-hidden="true" />
              {natureInfo.label}
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => setShowEditor((v) => !v)}
            aria-expanded={showEditor}
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition ${
              showEditor
                ? "border-neutral-300 bg-neutral-200/70 text-neutral-900"
                : "border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-100"
            }`}
          >
            <Pencil className="h-3 w-3" aria-hidden="true" />
            Éditer le texte
          </button>
          <button
            type="button"
            onClick={onTriggerUpload}
            title="Importer un fichier (.md, .txt, .json)"
            aria-label="Importer un fichier"
            className="inline-flex items-center gap-1 rounded-md border border-neutral-200 bg-white px-2 py-1 text-[11px] font-medium text-neutral-700 transition hover:bg-neutral-100"
          >
            <Upload className="h-3 w-3" aria-hidden="true" />
            <span className="sr-only sm:not-sr-only">Importer</span>
          </button>
        </div>
      </header>

      {/* 2. Scrollable middle area */}
      <main
        id="principal"
        className="flex-1 space-y-3 overflow-y-auto px-3.5 py-3"
        aria-live="polite"
      >
        {errorMsg && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50/70 px-3 py-2 text-xs text-rose-900"
          >
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Avertissement obligatoire Réel / Anticipation (Règle #2) */}
        {result?.avertissementAnticipation && (
          <div
            role="note"
            className="flex items-start gap-2 rounded-xl border border-violet-200/80 bg-violet-50/60 px-3 py-2 text-xs leading-relaxed text-violet-950"
          >
            <AlertTriangle
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-violet-600"
              aria-hidden="true"
            />
            <div>
              <span className="font-semibold">Distinction Réel / Anticipation — </span>
              {result.avertissementAnticipation}
            </div>
          </div>
        )}

        {/* Document editor box (open by default before first run, collapses after result) */}
        {(showEditor || !result) && (
          <section
            aria-label="Texte du document"
            className="rounded-xl border border-neutral-200 bg-neutral-50/50 p-2.5"
          >
            <div className="mb-1.5 flex items-center justify-between text-[11px] text-neutral-500">
              <span>
                Texte analysé · <strong className="font-medium text-neutral-700">{wordCount} mots</strong>
              </span>
              <button
                type="button"
                onClick={onLoadDemo}
                className="font-medium text-neutral-600 underline decoration-neutral-300 underline-offset-2 hover:text-neutral-900"
              >
                Exemple démo
              </button>
            </div>
            <label htmlFor="embed-doc-editor" className="sr-only">
              Contenu du document à analyser
            </label>
            <textarea
              id="embed-doc-editor"
              value={documentText}
              onChange={(e) => setDocumentText(e.target.value)}
              rows={5}
              placeholder="Collez ou écrivez votre texte ici, ou importez un fichier…"
              className="w-full resize-y rounded-lg border border-neutral-200/80 bg-white p-2.5 text-xs leading-relaxed text-[#191919] placeholder:text-neutral-400 focus:border-neutral-400 focus:outline-none"
            />
          </section>
        )}

        {/* Loading state */}
        {isRunning && (
          <div className="space-y-2.5 rounded-xl border border-neutral-200 bg-[#fafafa] p-3">
            <div className="flex items-center gap-2 text-xs font-medium text-neutral-900">
              <Loader2 className="h-4 w-4 animate-spin text-neutral-700" aria-hidden="true" />
              <span>Les 4 agents analysent votre demande…</span>
            </div>
            <AgentPipelineBar traces={result?.traces ?? []} isRunning={true} />
          </div>
        )}

        {/* Results state */}
        {result && !isRunning && (
          <div className="space-y-3">
            {/* Direct answer bubble */}
            <div className="rounded-xl border border-neutral-200 bg-[#fbfbfa] p-3 text-xs leading-relaxed text-neutral-800">
              <div className="mb-1 flex items-center justify-between text-[11px] text-neutral-400">
                <span className="inline-flex items-center gap-1 font-semibold text-neutral-900">
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  DocAgent
                </span>
                <span className="font-mono">
                  {(result.dureeTotaleMs / 1000).toFixed(1)}s
                </span>
              </div>
              <p>{result.reponseAssistant}</p>
            </div>

            {chatHistory.length > 2 && (
              <details className="rounded-xl border border-neutral-200/80 bg-white px-3 py-2 text-xs">
                <summary className="cursor-pointer text-[11px] font-medium text-neutral-500 hover:text-neutral-900">
                  Historique de la conversation ({Math.floor(chatHistory.length / 2)} échanges)
                </summary>
                <div className="mt-2 space-y-1.5">
                  {chatHistory.slice(-4).map((turn, idx) => (
                    <div
                      key={idx}
                      className={`rounded-lg px-2.5 py-1.5 text-[11px] ${
                        turn.role === "user"
                          ? "bg-neutral-900 text-white"
                          : "border border-neutral-200 bg-neutral-50 text-neutral-700"
                      }`}
                    >
                      <span className="font-semibold">
                        {turn.role === "user" ? "Vous : " : "DocAgent : "}
                      </span>
                      {turn.content}
                    </div>
                  ))}
                </div>
              </details>
            )}

            {/* Compact 4-tab switcher */}
            <div
              role="tablist"
              aria-label="Résultats DocAgent"
              className="grid grid-cols-4 gap-1 rounded-lg bg-neutral-100 p-1"
            >
              {(
                [
                  { id: "diff", label: "Diff", count: result.propositions.length },
                  { id: "anomalies", label: "Anomalies", count: result.anomalies.length },
                  { id: "synthese", label: "Synthèse" },
                  { id: "exporter", label: "Exporter" },
                ] as { id: EmbedTab; label: string; count?: number }[]
              ).map((tab) => {
                const selected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex items-center justify-center gap-1 rounded-md px-1.5 py-1.5 text-[11px] font-medium transition ${
                      selected
                        ? "bg-white text-neutral-950 shadow-2xs"
                        : "text-neutral-500 hover:text-neutral-900"
                    }`}
                  >
                    <span>{tab.label}</span>
                    {tab.count !== undefined && (
                      <span className="font-mono text-[10px] text-neutral-400">{tab.count}</span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Tab content */}
            {activeTab === "diff" && (
              <DiffViewer
                original={documentText}
                improved={result.documentAmeliore}
                proposals={result.propositions}
                appliedIds={appliedProposalIds}
                rejectedIds={rejectedProposalIds}
                onAcceptAll={onAcceptAll}
                onRejectAll={onRejectAll}
                onApplyProposal={onApplyProposal}
                onRejectProposal={onRejectProposal}
              />
            )}

            {activeTab === "anomalies" && (
              <div className="space-y-2">
                {result.anomalies.length === 0 ? (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5 text-xs text-emerald-900">
                    Aucune anomalie critique détectée.
                  </div>
                ) : (
                  <ul className="space-y-2">
                    {result.anomalies.map((ano) => (
                      <li
                        key={ano.id}
                        className="rounded-xl border border-neutral-200 bg-white p-3 text-xs"
                      >
                        <div className="mb-1 flex flex-wrap items-center justify-between gap-1.5">
                          <SeverityBadge gravite={ano.gravite} />
                          <span className="font-mono text-[10px] text-neutral-400">{ano.type}</span>
                        </div>
                        <div className="font-semibold text-neutral-900">{ano.titre}</div>
                        <p className="mt-1 leading-relaxed text-neutral-600">{ano.explication}</p>
                        <div className="mt-2 rounded-lg bg-neutral-50 px-2.5 py-1.5 text-[11px] text-neutral-800">
                          <span className="font-semibold">Suggestion : </span>
                          {ano.suggestion}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {activeTab === "synthese" && (
              <div className="space-y-2.5 text-xs">
                <div className="flex items-start justify-between gap-2.5 rounded-xl border border-neutral-200 bg-white p-3">
                  <div>
                    <h3 className="text-xs font-semibold text-neutral-900">
                      {result.synthese.titre}
                    </h3>
                    <p className="mt-1 leading-relaxed text-neutral-600">
                      {result.synthese.resumeExecutif}
                    </p>
                  </div>
                  <div className="shrink-0 rounded-lg border border-neutral-200 bg-neutral-50 px-2 py-1 text-center">
                    <div className="font-mono text-base font-bold text-neutral-900">
                      {result.synthese.scoreQualite}
                    </div>
                    <div className="text-[9px] text-neutral-500">/100</div>
                  </div>
                </div>

                {result.synthese.pointsCles.length > 0 && (
                  <div className="rounded-xl border border-neutral-200 bg-white p-3">
                    <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
                      Points clés
                    </div>
                    <ul className="space-y-1 text-neutral-700">
                      {result.synthese.pointsCles.map((pt, i) => (
                        <li key={i}>• {pt}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {result.synthese.recommandations.length > 0 && (
                  <div className="rounded-xl border border-neutral-200 bg-white p-3">
                    <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
                      Recommandations
                    </div>
                    <ul className="space-y-1 text-neutral-700">
                      {result.synthese.recommandations.map((rec, i) => (
                        <li key={i}>— {rec}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {activeTab === "exporter" && (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onCopy}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-3 py-2.5 text-xs font-medium text-neutral-800 transition hover:bg-neutral-50"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                      Texte copié !
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      Copier le texte
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => exportMarkdown(documentText, result)}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-3 py-2.5 text-xs font-medium text-neutral-800 transition hover:bg-neutral-50"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  Markdown (.md)
                </button>
                <button
                  type="button"
                  onClick={() => exportJson(documentText, result)}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-3 py-2.5 text-xs font-medium text-neutral-800 transition hover:bg-neutral-50"
                >
                  <FileCode2 className="h-3.5 w-3.5" aria-hidden="true" />
                  JSON (.json)
                </button>
                <button
                  type="button"
                  onClick={() => exportHtmlReport(documentText, result)}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-3 py-2.5 text-xs font-medium text-neutral-800 transition hover:bg-neutral-50"
                >
                  <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                  Rapport (.html)
                </button>
              </div>
            )}
          </div>
        )}
      </main>

      {/* 3. Fixed bottom composer — ALWAYS visible, 1 click to run */}
      <footer className="shrink-0 space-y-2 border-t border-neutral-200 bg-white px-3 py-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={isRunning}
            onClick={() => onRun("complet")}
            className="inline-flex items-center gap-1 rounded-full bg-neutral-900 px-2.5 py-1 text-[11px] font-medium text-white transition hover:bg-neutral-800 disabled:opacity-40"
          >
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            Analyser
          </button>
          {(
            [
              { mode: "correction", label: "Corriger" },
              { mode: "verification", label: "Vérifier" },
              { mode: "simplification", label: "Simplifier" },
              { mode: "synthese", label: "Résumer" },
            ] as { mode: RunMode; label: string }[]
          ).map((item) => (
            <button
              key={item.mode}
              type="button"
              disabled={isRunning}
              onClick={() => onRun(item.mode)}
              className="rounded-full border border-neutral-200 bg-white px-2.5 py-1 text-[11px] font-medium text-neutral-700 transition hover:border-neutral-300 hover:bg-neutral-50 hover:text-neutral-950 disabled:opacity-40"
            >
              {item.label}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            onRun("complet", instruction);
          }}
          className="flex items-center gap-2 rounded-2xl border border-neutral-200 bg-white px-3 py-1.5 shadow-[0_2px_12px_rgba(0,0,0,0.04)] transition focus-within:border-neutral-400"
        >
          <label htmlFor="embed-instruction-input" className="sr-only">
            Posez une question ou demandez une modification
          </label>
          <input
            id="embed-instruction-input"
            type="text"
            autoFocus
            value={instruction}
            onChange={(e) => setInstruction(e.target.value)}
            disabled={isRunning}
            placeholder="Posez une question ou demandez une modif…"
            className="flex-1 bg-transparent text-xs text-neutral-900 placeholder:text-neutral-400 focus:outline-none"
          />
          <button
            type="submit"
            disabled={isRunning || !instruction.trim()}
            aria-label="Envoyer à DocAgent"
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-neutral-900 text-white transition hover:bg-neutral-800 disabled:opacity-30"
          >
            {isRunning ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
        </form>
      </footer>
    </div>
  );
}
