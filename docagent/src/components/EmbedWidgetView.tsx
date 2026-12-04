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
import { DocAgentMascot } from "./DocAgentMascot";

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
  historique: { label: "Historique", dot: "bg-[#1f5f3f]" },
  anticipation: { label: "Anticipation · Fiction", dot: "bg-[#5b2a86]" },
  mixte: { label: "Mixte (Réel + Fiction)", dot: "bg-amber-700" },
  indeterminee: { label: "À qualifier", dot: "bg-[#8c877e]" },
};

function SeverityBadge({ gravite }: { gravite: DocumentIssue["gravite"] }) {
  if (gravite === "critique") {
    return (
      <span className="inline-flex items-center gap-1 rounded-[2px] border border-[#b3261e]/30 bg-[#fdf2f1] px-1.5 py-0.5 text-[11px] font-medium text-[#b3261e]">
        <AlertCircle className="h-3 w-3" aria-hidden="true" />
        Critique
      </span>
    );
  }
  if (gravite === "moyenne") {
    return (
      <span className="inline-flex items-center gap-1 rounded-[2px] border border-amber-700/25 bg-[#fff8e6] px-1.5 py-0.5 text-[11px] font-medium text-amber-900">
        <AlertTriangle className="h-3 w-3" aria-hidden="true" />
        Attention
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-[2px] border border-[#d8d4cc] bg-[#f3f1ed] px-1.5 py-0.5 text-[11px] font-medium text-[#555555]">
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
    <div className="flex h-screen w-full flex-col overflow-hidden bg-[#faf8f4] text-[#1b1b1b]">
      {/* 1. Compact top strip */}
      <header className="flex shrink-0 items-center justify-between gap-2 border-b border-[#d8d4cc] bg-[#fffcf8] px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <DocAgentMascot size={18} className="shrink-0" />
          <span className="truncate font-serif text-base text-[#1b1b1b]">{docTitle}</span>
          {natureInfo && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-[2px] border border-[#d8d4cc] bg-white px-2 py-0.5 text-[10px] font-medium text-[#1b1b1b]">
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
            className={`inline-flex items-center gap-1 rounded-[2px] border px-2 py-1 text-[11px] font-medium transition ${
              showEditor
                ? "border-[#1b1b1b] bg-[#1b1b1b] text-[#faf8f4]"
                : "border-[#d8d4cc] bg-white text-[#1b1b1b] hover:border-[#1b1b1b] hover:bg-[#f3f1ed]"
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
            className="inline-flex items-center gap-1 rounded-[2px] border border-[#d8d4cc] bg-white px-2 py-1 text-[11px] font-medium text-[#1b1b1b] transition hover:border-[#1b1b1b] hover:bg-[#f3f1ed]"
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
            className="flex items-center gap-2 rounded-[2px] border-l-2 border-[#b3261e] bg-white px-3 py-2 text-xs text-[#8c1d18]"
          >
            <AlertCircle className="h-4 w-4 shrink-0 text-[#b3261e]" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Avertissement obligatoire Réel / Anticipation (Règle #2) */}
        {result?.avertissementAnticipation && (
          <div
            role="note"
            className="flex items-start gap-2 rounded-[2px] border-l-2 border-[#5b2a86] bg-[#e7aaff]/35 px-3 py-2 text-xs leading-relaxed text-[#1b1b1b]"
          >
            <AlertTriangle
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#5b2a86]"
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
            className="rounded-[2px] border border-[#d8d4cc] bg-[#fffcf8] p-2.5"
          >
            <div className="mb-1.5 flex items-center justify-between text-[11px] text-[#555555]">
              <span>
                Texte analysé · <strong className="font-medium text-[#1b1b1b]">{wordCount} mots</strong>
              </span>
              <button
                type="button"
                onClick={onLoadDemo}
                className="font-medium text-[#1b1b1b] underline decoration-[#d8d4cc] underline-offset-2 transition hover:text-[#b3261e] hover:decoration-[#b3261e]"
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
              className="w-full resize-y rounded-[2px] border border-[#d8d4cc] bg-white p-2.5 text-xs leading-relaxed text-[#1b1b1b] placeholder:text-[#8c877e] focus:border-[#1b1b1b] focus:outline-none"
            />
          </section>
        )}

        {/* Loading state */}
        {isRunning && (
          <div className="space-y-2.5 rounded-[2px] border border-[#d8d4cc] bg-white p-3">
            <div className="flex items-center gap-2 text-xs font-medium text-[#1b1b1b]">
              <Loader2 className="h-4 w-4 animate-spin text-[#1b1b1b]" aria-hidden="true" />
              <span className="font-serif text-base italic">Les 4 agents analysent votre demande…</span>
            </div>
            <AgentPipelineBar traces={result?.traces ?? []} isRunning={true} />
          </div>
        )}

        {/* Results state */}
        {result && !isRunning && (
          <div className="space-y-3">
            {/* Direct answer bubble */}
            <div className="rounded-[2px] border border-[#d8d4cc] bg-white p-3 text-xs leading-relaxed text-[#1b1b1b]">
              <div className="mb-1 flex items-center justify-between text-[11px] text-[#555555]">
                <span className="inline-flex items-center gap-1.5 font-serif text-sm italic text-[#1b1b1b]">
                  <DocAgentMascot size={16} className="shrink-0" />
                  DocAgent
                </span>
                <span className="font-mono text-[10px]">
                  {(result.dureeTotaleMs / 1000).toFixed(1)}s
                </span>
              </div>
              <p>{result.reponseAssistant}</p>
            </div>

            {chatHistory.length > 2 && (
              <details className="rounded-[2px] border border-[#d8d4cc] bg-white px-3 py-2 text-xs">
                <summary className="cursor-pointer text-[11px] font-medium text-[#555555] hover:text-[#1b1b1b]">
                  Historique de la conversation ({Math.floor(chatHistory.length / 2)} échanges)
                </summary>
                <div className="mt-2 space-y-1.5">
                  {chatHistory.slice(-4).map((turn, idx) => (
                    <div
                      key={idx}
                      className={`rounded-[2px] px-2.5 py-1.5 text-[11px] ${
                        turn.role === "user"
                          ? "bg-[#1b1b1b] text-[#faf8f4]"
                          : "border border-[#d8d4cc] bg-[#faf8f4] text-[#1b1b1b]"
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
              className="grid grid-cols-4 gap-1 rounded-[2px] border border-[#d8d4cc] bg-[#f3f1ed] p-1"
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
                    className={`inline-flex items-center justify-center gap-1 rounded-[2px] px-1.5 py-1.5 text-[11px] font-medium transition ${
                      selected
                        ? "bg-[#1b1b1b] text-[#faf8f4]"
                        : "text-[#555555] hover:bg-white hover:text-[#1b1b1b]"
                    }`}
                  >
                    <span>{tab.label}</span>
                    {tab.count !== undefined && (
                      <span
                        className={`font-mono text-[10px] ${
                          selected ? "text-[#d8d4cc]" : "text-[#8c877e]"
                        }`}
                      >
                        {tab.count}
                      </span>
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
                  <div className="rounded-[2px] border-l-2 border-[#1f5f3f] bg-white p-3.5 text-xs text-[#1f5f3f]">
                    Aucune anomalie critique détectée.
                  </div>
                ) : (
                  <ul className="space-y-2">
                    {result.anomalies.map((ano) => (
                      <li
                        key={ano.id}
                        className="rounded-[2px] border border-[#d8d4cc] bg-white p-3 text-xs"
                      >
                        <div className="mb-1 flex flex-wrap items-center justify-between gap-1.5">
                          <SeverityBadge gravite={ano.gravite} />
                          <span className="font-mono text-[10px] text-[#555555]">{ano.type}</span>
                        </div>
                        <div className="font-semibold text-[#1b1b1b]">{ano.titre}</div>
                        <p className="mt-1 leading-relaxed text-[#555555]">{ano.explication}</p>
                        <div className="mt-2 rounded-[2px] border border-[#d8d4cc]/70 bg-[#faf8f4] px-2.5 py-1.5 text-[11px] text-[#1b1b1b]">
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
                <div className="flex items-start justify-between gap-2.5 rounded-[2px] border border-[#d8d4cc] bg-white p-3">
                  <div>
                    <h3 className="font-serif text-base font-normal text-[#1b1b1b]">
                      {result.synthese.titre}
                    </h3>
                    <p className="mt-1 leading-relaxed text-[#555555]">
                      {result.synthese.resumeExecutif}
                    </p>
                  </div>
                  <div className="shrink-0 rounded-[2px] border border-[#1b1b1b] bg-[#faf8f4] px-2 py-1 text-center">
                    <div className="font-serif text-lg italic leading-none text-[#1b1b1b]">
                      {result.synthese.scoreQualite}
                    </div>
                    <div className="text-[9px] text-[#555555]">/100</div>
                  </div>
                </div>

                {result.synthese.pointsCles.length > 0 && (
                  <div className="rounded-[2px] border border-[#d8d4cc] bg-white p-3">
                    <div className="mb-1.5 font-serif text-[11px] uppercase tracking-[0.14em] text-[#555555]">
                      Points clés
                    </div>
                    <ul className="space-y-1 text-[#1b1b1b]">
                      {result.synthese.pointsCles.map((pt, i) => (
                        <li key={i}>• {pt}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {result.synthese.recommandations.length > 0 && (
                  <div className="rounded-[2px] border border-[#d8d4cc] bg-white p-3">
                    <div className="mb-1.5 font-serif text-[11px] uppercase tracking-[0.14em] text-[#555555]">
                      Recommandations
                    </div>
                    <ul className="space-y-1 text-[#1b1b1b]">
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
                  className="flex items-center justify-center gap-1.5 rounded-[2px] border border-[#d8d4cc] bg-white px-3 py-2.5 text-xs font-medium text-[#1b1b1b] transition hover:border-[#1b1b1b] hover:bg-[#f3f1ed]"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#1f5f3f]" aria-hidden="true" />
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
                  className="flex items-center justify-center gap-1.5 rounded-[2px] border border-[#d8d4cc] bg-white px-3 py-2.5 text-xs font-medium text-[#1b1b1b] transition hover:border-[#1b1b1b] hover:bg-[#f3f1ed]"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  Markdown (.md)
                </button>
                <button
                  type="button"
                  onClick={() => exportJson(documentText, result)}
                  className="flex items-center justify-center gap-1.5 rounded-[2px] border border-[#d8d4cc] bg-white px-3 py-2.5 text-xs font-medium text-[#1b1b1b] transition hover:border-[#1b1b1b] hover:bg-[#f3f1ed]"
                >
                  <FileCode2 className="h-3.5 w-3.5" aria-hidden="true" />
                  JSON (.json)
                </button>
                <button
                  type="button"
                  onClick={() => exportHtmlReport(documentText, result)}
                  className="flex items-center justify-center gap-1.5 rounded-[2px] border border-[#1b1b1b] bg-[#1b1b1b] px-3 py-2.5 text-xs font-medium text-[#faf8f4] transition hover:bg-white hover:text-[#1b1b1b]"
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
      <footer className="shrink-0 space-y-2 border-t border-[#d8d4cc] bg-[#fffcf8] px-3 py-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={isRunning}
            onClick={() => onRun("complet")}
            className="inline-flex items-center gap-1 rounded-[2px] border border-[#1b1b1b] bg-[#1b1b1b] px-2.5 py-1 text-[11px] font-medium text-[#faf8f4] transition hover:bg-white hover:text-[#1b1b1b] disabled:opacity-40"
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
              className="rounded-[2px] border border-[#d8d4cc] bg-white px-2.5 py-1 text-[11px] font-medium text-[#1b1b1b] transition hover:border-[#1b1b1b] hover:bg-[#f3f1ed] disabled:opacity-40"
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
          className="flex items-center gap-2 rounded-[2px] border border-[#d8d4cc] bg-white px-3 py-1.5 transition focus-within:border-[#1b1b1b]"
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
            className="flex-1 bg-transparent text-xs text-[#1b1b1b] placeholder:text-[#8c877e] focus:outline-none"
          />
          <button
            type="submit"
            disabled={isRunning || !instruction.trim()}
            aria-label="Envoyer à DocAgent"
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[2px] border border-[#1b1b1b] bg-[#1b1b1b] text-[#faf8f4] transition hover:bg-white hover:text-[#1b1b1b] disabled:opacity-30"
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
