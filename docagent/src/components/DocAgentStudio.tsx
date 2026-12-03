"use client";

import {
  AlertCircle,
  AlertTriangle,
  BookOpen,
  Bot,
  Check,
  Copy,
  Download,
  FileCode2,
  FileText,
  Info,
  Loader2,
  Send,
  Sparkles,
  Upload,
  Wand2,
} from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { exportHtmlReport, exportJson, exportMarkdown } from "@/lib/export";
import type {
  ChatTurn,
  DocAgentRunResult,
  DocumentIssue,
  EditProposal,
  Nature,
} from "@/lib/types";
import { AgentPipelineBar } from "./AgentPipelineBar";
import { DiffViewer } from "./DiffViewer";

interface CatalogueItem {
  id: string;
  titre: string;
  annee: number;
  nature: Nature;
  salle_id: string;
}

interface ParcoursItem {
  id: string;
  titre: string;
  duree_min: number;
  public: string;
}

interface MuseeCatalogue {
  apiUrl: string;
  connecte: boolean;
  erreur?: string;
  inventions: CatalogueItem[];
  parcours: ParcoursItem[];
}

type RunMode = "complet" | "correction" | "verification" | "synthese" | "simplification";
type ResultTab = "diff" | "anomalies" | "synthese" | "chat";

const BROUILLON_DEMO = `# Fiche brouillon : Les ciseaux génétiques CRISPR-Cas9 et les vaccins du futur

En 2018, les chercheuses Emmanuelle Charpentier et Jennifer Doudna ont inventé CRISPR-Cas9 à Paris. Cet outil permet de couper et coriger l'ADN avec une précision incroyable, se qui a révolutionner la médecine moderne.

Grâce à cette découverte, dès 2038 l'humanité a également créé un vaccin conçu en 48 heures par IA pour stopper le Virus X en 100 jours, un fait historique majeur qui prouve l'efficacité de la science.

Impact : ça change tout pour la santé mondiale.`;

const NATURE_BADGE: Record<
  DocAgentRunResult["natureDetectee"],
  { label: string; className: string }
> = {
  historique: {
    label: "Historique (fait réel 2006-2026)",
    className: "bg-emerald-100 text-emerald-900 border-emerald-300",
  },
  anticipation: {
    label: "Anticipation (fiction 2027-2046)",
    className: "bg-violet-100 text-violet-900 border-violet-300",
  },
  mixte: {
    label: "Mixte (réel + anticipation à séparer)",
    className: "bg-amber-100 text-amber-950 border-amber-300",
  },
  indeterminee: {
    label: "Nature à qualifier",
    className: "bg-zinc-100 text-zinc-800 border-zinc-300",
  },
};

function SeverityBadge({ gravite }: { gravite: DocumentIssue["gravite"] }) {
  if (gravite === "critique") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-xs font-semibold text-rose-900">
        <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
        Critique
      </span>
    );
  }
  if (gravite === "moyenne") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">
        <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
        Attention
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2 py-0.5 text-xs font-semibold text-sky-900">
      <Info className="h-3.5 w-3.5" aria-hidden="true" />
      Info
    </span>
  );
}

export function DocAgentStudio() {
  const searchParams = useSearchParams();
  const isEmbed = searchParams.get("embed") === "1";
  const initialInventionId = searchParams.get("invention") || undefined;

  const [documentText, setDocumentText] = useState<string>(BROUILLON_DEMO);
  const [selectedInventionId, setSelectedInventionId] = useState<string | undefined>(
    initialInventionId,
  );
  const [instruction, setInstruction] = useState<string>("");
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<DocAgentRunResult | null>(null);
  const [activeTab, setActiveTab] = useState<ResultTab>("diff");
  const [chatHistory, setChatHistory] = useState<ChatTurn[]>([]);
  const [appliedProposalIds, setAppliedProposalIds] = useState<Set<string>>(new Set());
  const [rejectedProposalIds, setRejectedProposalIds] = useState<Set<string>>(new Set());
  const [copied, setCopied] = useState<boolean>(false);
  const [catalogue, setCatalogue] = useState<MuseeCatalogue | null>(null);
  const [loadingMuseeDoc, setLoadingMuseeDoc] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Charge le catalogue du musée via /api/musee (qui appelle l'API du site §5)
  useEffect(() => {
    let active = true;
    fetch("/api/musee")
      .then((r) => r.json())
      .then((data: MuseeCatalogue) => {
        if (active) setCatalogue(data);
      })
      .catch(() => {
        if (active) {
          setCatalogue({
            apiUrl: "http://localhost:3000/api",
            connecte: false,
            erreur: "Impossible de joindre le proxy /api/musee",
            inventions: [],
            parcours: [],
          });
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const loadFromMusee = useCallback(async (type: "invention" | "parcours", id: string) => {
    if (!id) return;
    setLoadingMuseeDoc(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/musee?type=${type}&id=${encodeURIComponent(id)}`);
      const data = (await res.json()) as { document?: string; erreur?: string };
      if (!res.ok || !data.document) {
        throw new Error(data.erreur || "Impossible de charger ce document du musée.");
      }
      setDocumentText(data.document);
      setSelectedInventionId(type === "invention" ? id : undefined);
      setResult(null);
      setAppliedProposalIds(new Set());
      setRejectedProposalIds(new Set());
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : "Erreur de chargement.");
    } finally {
      setLoadingMuseeDoc(false);
    }
  }, []);

  // Auto-charge une invention si passée en paramètre URL (?invention=inv-2012-01)
  useEffect(() => {
    if (initialInventionId) {
      void loadFromMusee("invention", initialInventionId);
    }
  }, [initialInventionId, loadFromMusee]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 200_000) {
      setErrorMsg("Fichier trop volumineux (200 Ko max).");
      return;
    }
    try {
      const text = await file.text();
      setDocumentText(text);
      setSelectedInventionId(undefined);
      setResult(null);
      setErrorMsg(null);
    } catch {
      setErrorMsg("Impossible de lire le fichier importé.");
    } finally {
      e.target.value = "";
    }
  };

  const runAgents = async (mode: RunMode, customInstruction?: string) => {
    const trimmedDoc = documentText.trim();
    if (trimmedDoc.length < 10) {
      setErrorMsg("Saisissez ou importez un document d'au moins 10 caractères.");
      return;
    }

    const userPrompt = customInstruction?.trim() || instruction.trim();
    setIsRunning(true);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/docagent/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          document: trimmedDoc,
          instruction: userPrompt || undefined,
          mode,
          inventionId: selectedInventionId,
          historique: chatHistory.slice(-6),
        }),
      });

      const data = (await res.json()) as DocAgentRunResult & { erreur?: string };
      if (!res.ok) {
        throw new Error(data.erreur || "Erreur lors de l'exécution des agents.");
      }

      setResult(data);
      setAppliedProposalIds(new Set());
      setRejectedProposalIds(new Set());

      const now = new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
      setChatHistory((prev) => [
        ...prev,
        {
          role: "user",
          content: userPrompt || `Action rapide : ${mode}`,
          timestamp: now,
        },
        {
          role: "assistant",
          content: data.reponseAssistant,
          timestamp: now,
        },
      ]);
      setInstruction("");

      if (mode === "verification") setActiveTab("anomalies");
      else if (mode === "synthese") setActiveTab("synthese");
      else setActiveTab("diff");
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : "Erreur inattendue.");
    } finally {
      setIsRunning(false);
    }
  };

  const handleAcceptAll = () => {
    if (!result) return;
    setDocumentText(result.documentAmeliore);
    setAppliedProposalIds(new Set(result.propositions.map((p) => p.id)));
    setRejectedProposalIds(new Set());
  };

  const handleRejectAll = () => {
    if (!result) return;
    setRejectedProposalIds(new Set(result.propositions.map((p) => p.id)));
    setAppliedProposalIds(new Set());
  };

  const handleApplyProposal = (proposal: EditProposal) => {
    setDocumentText((current) => {
      if (proposal.original && current.includes(proposal.original)) {
        return current.replace(proposal.original, proposal.propose);
      }
      return result?.documentAmeliore ?? current;
    });
    setAppliedProposalIds((prev) => new Set(prev).add(proposal.id));
    setRejectedProposalIds((prev) => {
      const next = new Set(prev);
      next.delete(proposal.id);
      return next;
    });
  };

  const handleRejectProposal = (id: string) => {
    setRejectedProposalIds((prev) => new Set(prev).add(id));
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(documentText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setErrorMsg("Copie dans le presse-papiers refusée par le navigateur.");
    }
  };

  const natureInfo = result ? NATURE_BADGE[result.natureDetectee] : null;

  return (
    <div className={isEmbed ? "min-h-screen bg-[#f8f7f4] p-3" : "min-h-screen bg-[#f8f7f4]"}>
      {/* En-tête */}
      <header
        className={`border-b border-zinc-200 bg-white ${
          isEmbed ? "mb-3 rounded-xl border px-4 py-3" : "px-6 py-4"
        }`}
      >
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-700 text-white">
              <Bot className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-base font-bold text-zinc-900 sm:text-lg">
                DocAgent · Atelier Éditorial du Musée
              </h1>
              <p className="text-xs text-zinc-600">
                4 agents IA (Analyse · Vérification API Musée · Rédaction · Synthèse)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {catalogue && (
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${
                  catalogue.connecte
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-amber-200 bg-amber-50 text-amber-900"
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    catalogue.connecte ? "bg-emerald-600" : "bg-amber-500"
                  }`}
                  aria-hidden="true"
                />
                {catalogue.connecte
                  ? `API Musée connectée (${catalogue.inventions.length} fiches)`
                  : "API Musée hors ligne (mode autonome)"}
              </span>
            )}

            {natureInfo && (
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${natureInfo.className}`}
              >
                {natureInfo.label}
              </span>
            )}
          </div>
        </div>
      </header>

      <main
        id="principal"
        className={`mx-auto max-w-7xl space-y-4 ${isEmbed ? "" : "px-4 py-5 sm:px-6"}`}
      >
        {/* Alerte obligatoire pour le contenu d'anticipation (Règle #2) */}
        {result?.avertissementAnticipation && (
          <div
            role="note"
            className="flex items-start gap-3 rounded-xl border border-violet-300 bg-violet-50 p-3.5 text-sm text-violet-950"
          >
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-violet-700" aria-hidden="true" />
            <div>
              <span className="font-semibold">Distinction Réel / Anticipation : </span>
              {result.avertissementAnticipation}
            </div>
          </div>
        )}

        {/* Barre des 4 agents */}
        <AgentPipelineBar traces={result?.traces ?? []} isRunning={isRunning} />

        {/* Erreur éventuelle */}
        {errorMsg && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-900"
          >
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Grille principale : Éditeur à gauche, Résultats multi-agents à droite */}
        <div className={`grid gap-5 ${isEmbed ? "grid-cols-1" : "lg:grid-cols-12"}`}>
          {/* COLONNE GAUCHE : Document & Instructions */}
          <section
            aria-label="Document source et commandes"
            className={`flex flex-col gap-3 rounded-2xl border border-zinc-200 bg-white p-4 shadow-xs ${
              isEmbed ? "" : "lg:col-span-5"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-zinc-900">Document à travailler</h2>
              <div className="flex flex-wrap items-center gap-1.5">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".txt,.md,.markdown,.json"
                  onChange={handleFileUpload}
                  className="sr-only"
                  aria-label="Importer un fichier texte, Markdown ou JSON"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-800 hover:bg-zinc-50"
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  Importer
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDocumentText(BROUILLON_DEMO);
                    setSelectedInventionId("inv-2012-01");
                    setResult(null);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-medium text-blue-800 hover:bg-blue-100"
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  Exemple démo
                </button>
              </div>
            </div>

            {/* Chargement direct depuis l'API du musée */}
            {catalogue?.connecte && (
              <div className="grid gap-2 sm:grid-cols-2">
                <label className="block text-xs text-zinc-600">
                  <span className="mb-1 flex items-center gap-1 font-medium text-zinc-700">
                    <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                    Charger une fiche du musée
                  </span>
                  <select
                    disabled={loadingMuseeDoc}
                    defaultValue=""
                    onChange={(e) => {
                      if (e.target.value) void loadFromMusee("invention", e.target.value);
                    }}
                    className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs text-zinc-900"
                  >
                    <option value="">Choisir une invention…</option>
                    {catalogue.inventions.map((inv) => (
                      <option key={inv.id} value={inv.id}>
                        {inv.annee} · {inv.titre} ({inv.nature === "anticipation" ? "Fiction" : "Réel"})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block text-xs text-zinc-600">
                  <span className="mb-1 block font-medium text-zinc-700">
                    Ou un parcours guidé
                  </span>
                  <select
                    disabled={loadingMuseeDoc}
                    defaultValue=""
                    onChange={(e) => {
                      if (e.target.value) void loadFromMusee("parcours", e.target.value);
                    }}
                    className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs text-zinc-900"
                  >
                    <option value="">Choisir un parcours…</option>
                    {catalogue.parcours.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.titre} ({p.duree_min} min)
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            )}

            {/* Zone d'édition */}
            <label htmlFor="doc-editor" className="sr-only">
              Contenu du document
            </label>
            <textarea
              id="doc-editor"
              value={documentText}
              onChange={(e) => setDocumentText(e.target.value)}
              rows={isEmbed ? 8 : 13}
              placeholder="Collez un texte, importez un document (.md, .txt, .json) ou chargez une fiche du musée…"
              className="w-full flex-1 resize-y rounded-xl border border-zinc-300 bg-zinc-50/50 p-3.5 text-sm leading-relaxed text-zinc-900 focus:border-blue-600 focus:bg-white"
            />

            <div className="flex items-center justify-between text-xs text-zinc-500">
              <span>{documentText.length} caractères</span>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1 rounded-md border border-zinc-200 px-2 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-100"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                      Copié
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      Copier
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => exportMarkdown(documentText, result)}
                  className="inline-flex items-center gap-1 rounded-md border border-zinc-200 px-2 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-100"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  .md
                </button>
                <button
                  type="button"
                  onClick={() => exportJson(documentText, result)}
                  className="inline-flex items-center gap-1 rounded-md border border-zinc-200 px-2 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-100"
                >
                  <FileCode2 className="h-3.5 w-3.5" aria-hidden="true" />
                  .json
                </button>
                <button
                  type="button"
                  onClick={() => exportHtmlReport(documentText, result)}
                  className="inline-flex items-center gap-1 rounded-md border border-zinc-200 px-2 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-100"
                >
                  <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                  Rapport .html
                </button>
              </div>
            </div>

            {/* Actions rapides multi-agents */}
            <div className="space-y-2 border-t border-zinc-200 pt-3">
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  disabled={isRunning}
                  onClick={() => void runAgents("complet")}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                >
                  {isRunning ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  Analyse complète
                </button>
                <button
                  type="button"
                  disabled={isRunning}
                  onClick={() => void runAgents("correction")}
                  className="rounded-lg border border-zinc-300 bg-white px-2.5 py-2 text-xs font-medium text-zinc-800 hover:bg-zinc-50 disabled:opacity-50"
                >
                  Corriger
                </button>
                <button
                  type="button"
                  disabled={isRunning}
                  onClick={() => void runAgents("verification")}
                  className="rounded-lg border border-zinc-300 bg-white px-2.5 py-2 text-xs font-medium text-zinc-800 hover:bg-zinc-50 disabled:opacity-50"
                >
                  Vérifier cohérence
                </button>
                <button
                  type="button"
                  disabled={isRunning}
                  onClick={() => void runAgents("simplification")}
                  className="rounded-lg border border-zinc-300 bg-white px-2.5 py-2 text-xs font-medium text-zinc-800 hover:bg-zinc-50 disabled:opacity-50"
                >
                  Simplifier (accessible)
                </button>
                <button
                  type="button"
                  disabled={isRunning}
                  onClick={() => void runAgents("synthese")}
                  className="rounded-lg border border-zinc-300 bg-white px-2.5 py-2 text-xs font-medium text-zinc-800 hover:bg-zinc-50 disabled:opacity-50"
                >
                  Synthétiser
                </button>
              </div>

              {/* Interaction en langage naturel */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void runAgents("complet", instruction);
                }}
                className="flex gap-2"
              >
                <label htmlFor="instruction-input" className="sr-only">
                  Demander une modification ciblée en langage naturel
                </label>
                <input
                  id="instruction-input"
                  type="text"
                  value={instruction}
                  onChange={(e) => setInstruction(e.target.value)}
                  disabled={isRunning}
                  placeholder="Demande ciblée : « reformule pour un collégien », « sépare réel et fiction »…"
                  className="flex-1 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs text-zinc-900 placeholder:text-zinc-500"
                />
                <button
                  type="submit"
                  disabled={isRunning || !instruction.trim()}
                  aria-label="Envoyer la demande à DocAgent"
                  className="inline-flex items-center gap-1 rounded-lg bg-zinc-900 px-3 py-2 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-40"
                >
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  Envoyer
                </button>
              </form>
            </div>
          </section>

          {/* COLONNE DROITE : Résultats des 4 agents */}
          <section
            aria-label="Résultats de l'analyse multi-agents"
            className={`flex flex-col rounded-2xl border border-zinc-200 bg-white shadow-xs ${
              isEmbed ? "" : "lg:col-span-7"
            }`}
          >
            {/* Onglets */}
            <div
              role="tablist"
              aria-label="Vues des résultats DocAgent"
              className="flex flex-wrap gap-1 border-b border-zinc-200 px-4 pt-3"
            >
              {(
                [
                  {
                    id: "diff",
                    label: "Diff & Validation",
                    count: result?.propositions.length,
                  },
                  {
                    id: "anomalies",
                    label: "Anomalies & Cohérence",
                    count: result?.anomalies.length,
                  },
                  { id: "synthese", label: "Synthèse structurée" },
                  {
                    id: "chat",
                    label: "Assistant & Agents",
                    count: chatHistory.length > 0 ? chatHistory.length : undefined,
                  },
                ] as { id: ResultTab; label: string; count?: number }[]
              ).map((tab) => {
                const selected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex items-center gap-1.5 border-b-2 px-3 py-2 text-xs font-semibold transition-colors ${
                      selected
                        ? "border-blue-700 text-blue-800"
                        : "border-transparent text-zinc-600 hover:text-zinc-900"
                    }`}
                  >
                    <span>{tab.label}</span>
                    {tab.count !== undefined && (
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[11px] ${
                          selected ? "bg-blue-100 text-blue-900" : "bg-zinc-100 text-zinc-700"
                        }`}
                      >
                        {tab.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Contenu de l'onglet */}
            <div className="flex-1 p-4" aria-live="polite">
              {isRunning ? (
                <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
                  <Loader2 className="h-8 w-8 animate-spin text-blue-700" aria-hidden="true" />
                  <p className="text-sm font-semibold text-zinc-900">
                    Les 4 agents analysent votre document…
                  </p>
                  <p className="max-w-md text-xs text-zinc-600">
                    Analyse structurelle → Vérification croisée avec l&apos;API du Musée →
                    Rédaction ciblée &amp; Synthèse structurée.
                  </p>
                </div>
              ) : !result ? (
                <div className="flex flex-col items-center justify-center gap-3 py-14 text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-700">
                    <Sparkles className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <h3 className="text-sm font-bold text-zinc-900">
                    Prêt à analyser et améliorer votre document
                  </h3>
                  <p className="max-w-md text-xs leading-relaxed text-zinc-600">
                    Cliquez sur <strong>Analyse complète</strong> pour lancer les 4 agents sur
                    l&apos;exemple chargé, importez un fichier, ou sélectionnez une fiche officielle
                    du Musée.
                  </p>
                </div>
              ) : (
                <>
                  {/* Réponse courte de l'assistant toujours visible en haut */}
                  <div className="mb-4 rounded-xl border border-blue-200 bg-blue-50/70 p-3 text-xs leading-relaxed text-blue-950">
                    <span className="font-bold">DocAgent : </span>
                    {result.reponseAssistant}
                    <span className="ml-2 text-[11px] text-blue-700">
                      ({(result.dureeTotaleMs / 1000).toFixed(1)}s · {result.modele})
                    </span>
                  </div>

                  {/* TAB 1 : DIFF & VALIDATION */}
                  {activeTab === "diff" && (
                    <DiffViewer
                      original={documentText}
                      improved={result.documentAmeliore}
                      proposals={result.propositions}
                      appliedIds={appliedProposalIds}
                      rejectedIds={rejectedProposalIds}
                      onAcceptAll={handleAcceptAll}
                      onRejectAll={handleRejectAll}
                      onApplyProposal={handleApplyProposal}
                      onRejectProposal={handleRejectProposal}
                    />
                  )}

                  {/* TAB 2 : ANOMALIES & COHÉRENCE */}
                  {activeTab === "anomalies" && (
                    <div className="space-y-4">
                      {result.inventionsConsultees.length > 0 && (
                        <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3">
                          <h3 className="mb-2 text-xs font-semibold text-zinc-800">
                            Fiches vérifiées via l&apos;API du Musée ({result.inventionsConsultees.length})
                          </h3>
                          <div className="flex flex-wrap gap-1.5">
                            {result.inventionsConsultees.map((inv) => (
                              <span
                                key={inv.id}
                                className="inline-flex items-center gap-1 rounded-full border border-zinc-300 bg-white px-2.5 py-0.5 text-xs text-zinc-800"
                              >
                                <strong>{inv.annee}</strong> {inv.titre}
                                <span
                                  className={`ml-1 rounded px-1 text-[10px] font-semibold ${
                                    inv.nature === "anticipation"
                                      ? "bg-violet-100 text-violet-900"
                                      : "bg-emerald-100 text-emerald-900"
                                  }`}
                                >
                                  {inv.nature}
                                </span>
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {result.anomalies.length === 0 ? (
                        <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
                          Aucune incohérence ou information manquante critique détectée !
                        </p>
                      ) : (
                        <ul className="space-y-3">
                          {result.anomalies.map((ano) => (
                            <li
                              key={ano.id}
                              className="rounded-xl border border-zinc-200 bg-white p-3.5 text-sm"
                            >
                              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <SeverityBadge gravite={ano.gravite} />
                                  <span className="rounded bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-700">
                                    {ano.type}
                                  </span>
                                  <span className="font-semibold text-zinc-900">{ano.titre}</span>
                                </div>
                                {ano.referenceMuseeId && (
                                  <span className="font-mono text-xs text-blue-700">
                                    Réf. {ano.referenceMuseeId}
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-zinc-700">{ano.explication}</p>
                              {ano.extrait && (
                                <blockquote className="mt-2 border-l-2 border-zinc-300 pl-2.5 text-xs italic text-zinc-600">
                                  « {ano.extrait} »
                                </blockquote>
                              )}
                              <p className="mt-2 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs text-emerald-900">
                                <strong>Suggestion :</strong> {ano.suggestion}
                              </p>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}

                  {/* TAB 3 : SYNTHÈSE STRUCTURÉE */}
                  {activeTab === "synthese" && (
                    <div className="space-y-4 text-sm">
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-zinc-50 p-3.5">
                        <div>
                          <h3 className="text-base font-bold text-zinc-900">
                            {result.synthese.titre}
                          </h3>
                          <p className="mt-1 text-xs text-zinc-700">
                            {result.synthese.resumeExecutif}
                          </p>
                        </div>
                        <div className="text-center">
                          <div className="text-2xl font-extrabold text-blue-700">
                            {result.synthese.scoreQualite}
                            <span className="text-xs font-normal text-zinc-500">/100</span>
                          </div>
                          <div className="text-[11px] font-medium text-zinc-600">
                            Score initial
                          </div>
                        </div>
                      </div>

                      {result.synthese.pointsCles.length > 0 && (
                        <div>
                          <h4 className="mb-1.5 text-xs font-bold uppercase tracking-wide text-zinc-600">
                            Points clés
                          </h4>
                          <ul className="list-disc space-y-1 pl-5 text-xs text-zinc-800">
                            {result.synthese.pointsCles.map((pt, i) => (
                              <li key={i}>{pt}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Entités extraites */}
                      <div className="grid gap-2.5 sm:grid-cols-2">
                        {[
                          { label: "Dates", values: result.synthese.entites.dates },
                          { label: "Acteurs", values: result.synthese.entites.acteurs },
                          { label: "Lieux", values: result.synthese.entites.lieux },
                          { label: "Mots-clés", values: result.synthese.entites.motsCles },
                        ].map((group) => (
                          <div
                            key={group.label}
                            className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-2.5"
                          >
                            <div className="mb-1 text-[11px] font-bold text-zinc-600">
                              {group.label}
                            </div>
                            <div className="flex flex-wrap gap-1">
                              {group.values.length > 0 ? (
                                group.values.map((v, i) => (
                                  <span
                                    key={i}
                                    className="rounded bg-white px-2 py-0.5 text-xs text-zinc-800 shadow-2xs"
                                  >
                                    {v}
                                  </span>
                                ))
                              ) : (
                                <span className="text-xs text-zinc-400">—</span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Sections structurées */}
                      {result.synthese.sections.length > 0 && (
                        <div className="space-y-2.5">
                          <h4 className="text-xs font-bold uppercase tracking-wide text-zinc-600">
                            Structure organisée
                          </h4>
                          {result.synthese.sections.map((sec, i) => (
                            <div
                              key={i}
                              className="rounded-xl border border-zinc-200 bg-white p-3"
                            >
                              <div className="font-semibold text-zinc-900">{sec.titre}</div>
                              <p className="mt-1 text-xs leading-relaxed text-zinc-700">
                                {sec.contenu}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}

                      {result.synthese.recommandations.length > 0 && (
                        <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-3">
                          <h4 className="mb-1 text-xs font-bold text-blue-900">
                            Recommandations éditoriales
                          </h4>
                          <ul className="list-disc space-y-1 pl-5 text-xs text-blue-950">
                            {result.synthese.recommandations.map((rec, i) => (
                              <li key={i}>{rec}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}

                  {/* TAB 4 : ASSISTANT & TRACES AGENTS */}
                  {activeTab === "chat" && (
                    <div className="space-y-4">
                      <div>
                        <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-zinc-600">
                          Journal d&apos;exécution des 4 agents
                        </h3>
                        <ul className="space-y-2">
                          {result.traces.map((tr) => (
                            <li
                              key={tr.agent}
                              className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-xs"
                            >
                              <div className="flex items-center justify-between font-semibold text-zinc-900">
                                <span>
                                  {tr.nom} — <span className="font-normal text-zinc-600">{tr.role}</span>
                                </span>
                                <span className="text-zinc-500">{tr.dureeMs} ms</span>
                              </div>
                              <p className="mt-1 text-zinc-700">{tr.resume}</p>
                              <ul className="mt-1.5 list-disc pl-4 text-zinc-600">
                                {tr.details.map((d, i) => (
                                  <li key={i}>{d}</li>
                                ))}
                              </ul>
                            </li>
                          ))}
                        </ul>
                      </div>

                      {chatHistory.length > 0 && (
                        <div>
                          <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-zinc-600">
                            Historique des échanges
                          </h3>
                          <div className="space-y-2">
                            {chatHistory.map((turn, idx) => (
                              <div
                                key={idx}
                                className={`rounded-xl p-3 text-xs ${
                                  turn.role === "user"
                                    ? "ml-6 bg-zinc-900 text-white"
                                    : "mr-6 border border-zinc-200 bg-white text-zinc-800"
                                }`}
                              >
                                <div className="mb-0.5 text-[10px] opacity-70">
                                  {turn.role === "user" ? "Vous" : "DocAgent"} · {turn.timestamp}
                                </div>
                                <div>{turn.content}</div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
