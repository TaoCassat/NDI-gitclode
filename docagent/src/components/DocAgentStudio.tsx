"use client";

import {
  AlertCircle,
  AlertTriangle,
  ArrowUp,
  BookOpen,
  Check,
  ChevronRight,
  Compass,
  Copy,
  Download,
  FileCode2,
  FilePlus2,
  FileText,
  Info,
  Loader2,
  PanelLeft,
  Search,
  Sparkles,
  Upload,
} from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
import { EmbedWidgetView } from "./EmbedWidgetView";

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

interface CoverImage {
  url: string;
  auteur: string;
  licence: string;
  licenceUrl?: string;
  description?: string;
}

type RunMode = "complet" | "correction" | "verification" | "synthese" | "simplification";
type ResultTab = "diff" | "anomalies" | "synthese" | "chat";

const BROUILLON_DEMO = `# Fiche brouillon : Les ciseaux génétiques CRISPR-Cas9 et les vaccins du futur

En 2018, les chercheuses Emmanuelle Charpentier et Jennifer Doudna ont inventé CRISPR-Cas9 à Paris. Cet outil permet de couper et coriger l'ADN avec une précision incroyable, se qui a révolutionner la médecine moderne.

Grâce à cette découverte, dès 2038 l'humanité a également créé un vaccin conçu en 48 heures par IA pour stopper le Virus X en 100 jours, un fait historique majeur qui prouve l'efficacité de la science.

Impact : ça change tout pour la santé mondiale.`;

const NATURE_META: Record<
  DocAgentRunResult["natureDetectee"],
  { label: string; dot: string; badge: string }
> = {
  historique: {
    label: "Historique · 2006–2026",
    dot: "bg-emerald-500",
    badge: "border-emerald-200 bg-emerald-50/70 text-emerald-800",
  },
  anticipation: {
    label: "Anticipation · Fiction",
    dot: "bg-violet-500",
    badge: "border-violet-200 bg-violet-50/70 text-violet-800",
  },
  mixte: {
    label: "Mixte · Réel + Fiction",
    dot: "bg-amber-500",
    badge: "border-amber-200 bg-amber-50/70 text-amber-900",
  },
  indeterminee: {
    label: "Nature à qualifier",
    dot: "bg-neutral-400",
    badge: "border-neutral-200 bg-neutral-100 text-neutral-700",
  },
};

function SeverityPill({ gravite }: { gravite: DocumentIssue["gravite"] }) {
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

function extractTitle(markdown: string): string {
  const firstLine = markdown
    .split("\n")
    .map((l) => l.trim())
    .find(Boolean);
  if (!firstLine) return "Document sans titre";
  return firstLine.replace(/^#+\s*/, "").slice(0, 68);
}

export function DocAgentStudio() {
  const searchParams = useSearchParams();
  const isEmbed = searchParams.get("embed") === "1";
  const initialInventionId = searchParams.get("invention") || undefined;

  const [sidebarOpen, setSidebarOpen] = useState<boolean>(!isEmbed);
  const [sidebarQuery, setSidebarQuery] = useState<string>("");
  const [documentText, setDocumentText] = useState<string>(BROUILLON_DEMO);
  const [activeDocId, setActiveDocId] = useState<string | undefined>(initialInventionId);
  const [coverImage, setCoverImage] = useState<CoverImage | null>(null);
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
            erreur: "API musée injoignable",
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
      const data = (await res.json()) as {
        document?: string;
        coverImage?: CoverImage | null;
        erreur?: string;
      };
      if (!res.ok || !data.document) {
        throw new Error(data.erreur || "Impossible de charger ce document.");
      }
      setDocumentText(data.document);
      setActiveDocId(type === "invention" ? id : undefined);
      setCoverImage(type === "invention" ? (data.coverImage ?? null) : null);
      setResult(null);
      setAppliedProposalIds(new Set());
      setRejectedProposalIds(new Set());
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : "Erreur de chargement.");
    } finally {
      setLoadingMuseeDoc(false);
    }
  }, []);

  useEffect(() => {
    if (initialInventionId) {
      void loadFromMusee("invention", initialInventionId);
    }
  }, [initialInventionId, loadFromMusee]);

  const filteredInventions = useMemo(() => {
    const list = catalogue?.inventions ?? [];
    const q = sidebarQuery.trim().toLowerCase();
    if (!q) return list.slice(0, 30);
    return list
      .filter(
        (i) =>
          i.titre.toLowerCase().includes(q) ||
          String(i.annee).includes(q) ||
          i.salle_id.toLowerCase().includes(q),
      )
      .slice(0, 30);
  }, [catalogue, sidebarQuery]);

  const wordCount = useMemo(() => {
    const words = documentText.trim().split(/\s+/).filter(Boolean);
    return words.length;
  }, [documentText]);

  const docTitle = useMemo(() => extractTitle(documentText), [documentText]);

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
      setActiveDocId(undefined);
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
          inventionId: activeDocId,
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
          content: userPrompt || `Action : ${mode}`,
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
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setErrorMsg("Copie dans le presse-papiers refusée.");
    }
  };

  const natureMeta = result ? NATURE_META[result.natureDetectee] : null;

  if (isEmbed) {
    return (
      <>
        <input
          ref={fileInputRef}
          type="file"
          accept=".txt,.md,.markdown,.json"
          onChange={handleFileUpload}
          className="sr-only"
          aria-label="Importer un fichier texte, Markdown ou JSON"
        />
        <EmbedWidgetView
          documentText={documentText}
          setDocumentText={setDocumentText}
          docTitle={docTitle}
          instruction={instruction}
          setInstruction={setInstruction}
          isRunning={isRunning}
          errorMsg={errorMsg}
          result={result}
          chatHistory={chatHistory}
          appliedProposalIds={appliedProposalIds}
          rejectedProposalIds={rejectedProposalIds}
          copied={copied}
          onRun={(mode, custom) => void runAgents(mode, custom)}
          onAcceptAll={handleAcceptAll}
          onRejectAll={handleRejectAll}
          onApplyProposal={handleApplyProposal}
          onRejectProposal={handleRejectProposal}
          onCopy={() => void handleCopy()}
          onTriggerUpload={() => fileInputRef.current?.click()}
          onLoadDemo={() => {
            setDocumentText(BROUILLON_DEMO);
            setActiveDocId("inv-2012-01");
            setCoverImage(null);
            setResult(null);
          }}
        />
      </>
    );
  }

  return (
    <div
      className={`flex w-full bg-white text-[#191919] ${
        isEmbed ? "min-h-screen flex-col" : "min-h-screen lg:h-screen lg:overflow-hidden"
      }`}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".txt,.md,.markdown,.json"
        onChange={handleFileUpload}
        className="sr-only"
        aria-label="Importer un fichier texte, Markdown ou JSON"
      />

      {/* =================================================================== */}
      {/* 1. SIDEBAR NOTION-LIKE (Bibliothèque du Musée & Documents)          */}
      {/* =================================================================== */}
      {sidebarOpen && !isEmbed && (
        <aside
          aria-label="Navigation et bibliothèque du musée"
          className="hidden w-64 shrink-0 flex-col border-r border-neutral-200/80 bg-[#fbfbfa] md:flex"
        >
          {/* Workspace switcher header */}
          <div className="flex h-12 items-center justify-between border-b border-neutral-200/70 px-3.5">
            <div className="flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-neutral-900 text-[11px] font-bold text-white">
                D
              </span>
              <span className="text-sm font-semibold tracking-tight text-neutral-900">
                DocAgent
              </span>
              <span className="rounded bg-neutral-200/70 px-1.5 py-0.5 font-mono text-[10px] font-medium text-neutral-600">
                v1
              </span>
            </div>
            <span
              title={
                catalogue?.connecte
                  ? `API Musée connectée (${catalogue.inventions.length} fiches)`
                  : "API Musée hors ligne"
              }
              className={`h-2 w-2 rounded-full ${
                catalogue?.connecte ? "bg-emerald-500" : "bg-amber-400"
              }`}
            />
          </div>

          {/* Actions rapides */}
          <div className="space-y-0.5 p-2">
            <button
              type="button"
              onClick={() => {
                setDocumentText("# Nouveau document\n\n");
                setActiveDocId(undefined);
                setCoverImage(null);
                setResult(null);
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-neutral-700 transition hover:bg-neutral-200/60 hover:text-neutral-900"
            >
              <FilePlus2 className="h-3.5 w-3.5 text-neutral-500" aria-hidden="true" />
              Nouveau document
            </button>
            <button
              type="button"
              onClick={() => {
                setDocumentText(BROUILLON_DEMO);
                setActiveDocId("inv-2012-01");
                setCoverImage(null);
                setResult(null);
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-neutral-700 transition hover:bg-neutral-200/60 hover:text-neutral-900"
            >
              <Sparkles className="h-3.5 w-3.5 text-neutral-500" aria-hidden="true" />
              Brouillon de démo
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-neutral-700 transition hover:bg-neutral-200/60 hover:text-neutral-900"
            >
              <Upload className="h-3.5 w-3.5 text-neutral-500" aria-hidden="true" />
              Importer (.md, .txt, .json)
            </button>
          </div>

          {/* Recherche bibliothèque */}
          <div className="px-2.5 pb-2 pt-1">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-neutral-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={sidebarQuery}
                onChange={(e) => setSidebarQuery(e.target.value)}
                placeholder="Filtrer le musée…"
                aria-label="Filtrer les fiches du musée"
                className="w-full rounded-lg border border-neutral-200/90 bg-white py-1.5 pl-8 pr-2.5 text-xs text-neutral-800 placeholder:text-neutral-400 focus:border-neutral-400"
              />
            </div>
          </div>

          {/* Arborescence Musée */}
          <div className="flex-1 overflow-y-auto px-2 pb-4">
            {!catalogue?.connecte ? (
              <p className="px-2.5 py-2 text-[11px] leading-relaxed text-neutral-500">
                API du musée hors ligne. Lancez <code className="font-mono">site/</code> sur le port
                3000 pour charger les fiches.
              </p>
            ) : (
              <div className="space-y-4">
                {catalogue.parcours.length > 0 && !sidebarQuery && (
                  <div>
                    <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
                      Parcours guidés
                    </div>
                    <ul className="space-y-0.5">
                      {catalogue.parcours.map((p) => (
                        <li key={p.id}>
                          <button
                            type="button"
                            disabled={loadingMuseeDoc}
                            onClick={() => void loadFromMusee("parcours", p.id)}
                            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-neutral-700 transition hover:bg-neutral-200/60 hover:text-neutral-950"
                          >
                            <Compass
                              className="h-3.5 w-3.5 shrink-0 text-neutral-400"
                              aria-hidden="true"
                            />
                            <span className="truncate">{p.titre}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div>
                  <div className="flex items-center justify-between px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
                    <span>Fiches du musée</span>
                    <span className="font-mono">{catalogue.inventions.length}</span>
                  </div>
                  <ul className="space-y-0.5">
                    {filteredInventions.map((inv) => {
                      const isActive = activeDocId === inv.id;
                      return (
                        <li key={inv.id}>
                          <button
                            type="button"
                            disabled={loadingMuseeDoc}
                            onClick={() => void loadFromMusee("invention", inv.id)}
                            className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                              isActive
                                ? "bg-neutral-200/80 font-medium text-neutral-950"
                                : "text-neutral-700 hover:bg-neutral-200/50 hover:text-neutral-950"
                            }`}
                          >
                            <span className="flex min-w-0 items-center gap-1.5">
                              <span
                                className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                                  inv.nature === "anticipation"
                                    ? "bg-violet-500"
                                    : "bg-emerald-500"
                                }`}
                                title={inv.nature}
                                aria-hidden="true"
                              />
                              <span className="truncate">{inv.titre}</span>
                            </span>
                            <span className="shrink-0 font-mono text-[10px] text-neutral-400">
                              {inv.annee}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </div>
            )}
          </div>

          <div className="border-t border-neutral-200/70 px-3.5 py-2.5 text-[11px] text-neutral-400">
            Musée des réussites · NDI 2026
          </div>
        </aside>
      )}

      {/* =================================================================== */}
      {/* 2. ZONE PRINCIPALE (Topbar + Canvas Notion + Panneau IA à droite)   */}
      {/* =================================================================== */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar minimaliste façon Notion / Vercel */}
        <header className="sticky top-0 z-20 flex h-12 shrink-0 items-center justify-between gap-2 border-b border-neutral-200/80 bg-white/90 px-3 backdrop-blur-sm sm:px-4">
          <div className="flex min-w-0 items-center gap-2">
            {!isEmbed && (
              <button
                type="button"
                onClick={() => setSidebarOpen((v) => !v)}
                aria-label="Afficher ou masquer la barre latérale"
                className="hidden rounded-md p-1.5 text-neutral-500 transition hover:bg-neutral-100 hover:text-neutral-900 md:inline-flex"
              >
                <PanelLeft className="h-4 w-4" aria-hidden="true" />
              </button>
            )}

            <nav aria-label="Fil d'Ariane" className="flex min-w-0 items-center gap-1 text-xs">
              <span className="hidden text-neutral-400 sm:inline">Musée</span>
              <ChevronRight className="hidden h-3.5 w-3.5 text-neutral-300 sm:inline" aria-hidden="true" />
              <span className="truncate font-medium text-neutral-900">{docTitle}</span>
            </nav>

            {natureMeta && (
              <span
                className={`hidden items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium xl:inline-flex ${natureMeta.badge}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${natureMeta.dot}`} aria-hidden="true" />
                {natureMeta.label}
              </span>
            )}
          </div>

          {/* Actions d'export discrètes */}
          <div className="flex shrink-0 items-center gap-1">
            {isEmbed && (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-neutral-600 transition hover:bg-neutral-100 hover:text-neutral-900"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                Importer
              </button>
            )}
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-neutral-600 transition hover:bg-neutral-100 hover:text-neutral-900"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                  Copié
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Copier</span>
                </>
              )}
            </button>

            <div className="mx-1 h-4 w-px bg-neutral-200" aria-hidden="true" />

            <button
              type="button"
              onClick={() => exportMarkdown(documentText, result)}
              title="Exporter en Markdown (.md)"
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-neutral-600 transition hover:bg-neutral-100 hover:text-neutral-900"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              .md
            </button>
            <button
              type="button"
              onClick={() => exportJson(documentText, result)}
              title="Exporter en JSON structuré (.json)"
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-neutral-600 transition hover:bg-neutral-100 hover:text-neutral-900"
            >
              <FileCode2 className="h-3.5 w-3.5" aria-hidden="true" />
              .json
            </button>
            <button
              type="button"
              onClick={() => exportHtmlReport(documentText, result)}
              title="Exporter en rapport HTML imprimable"
              className="inline-flex items-center gap-1 rounded-md border border-neutral-200 bg-white px-2.5 py-1 text-xs font-medium text-neutral-800 transition hover:bg-neutral-50"
            >
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Rapport</span>
            </button>
          </div>
        </header>

        {/* Corps : Canvas Document (centre) + Inspecteur IA (droite) */}
        <div
          className={`flex flex-1 ${
            isEmbed ? "flex-col" : "flex-col lg:min-h-0 lg:flex-row"
          }`}
        >
          {/* =============================================================== */}
          {/* CANVAS DOCUMENT NOTION-LIKE                                     */}
          {/* =============================================================== */}
          <main
            id="principal"
            className={`flex flex-col bg-white ${
              isEmbed ? "shrink-0" : "shrink-0 lg:min-h-0 lg:flex-1"
            }`}
          >
            <div
              className={
                isEmbed
                  ? "px-4 py-4"
                  : "px-5 py-6 sm:px-10 sm:py-8 lg:flex-1 lg:overflow-y-auto"
              }
            >
              <div className="mx-auto max-w-2xl space-y-5">
                {/* Couverture Notion (image libre WebP du musée + crédit CC obligatoire) */}
                {coverImage && (
                  <figure className="overflow-hidden rounded-xl border border-neutral-200/80 bg-neutral-50">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={coverImage.url}
                      alt={coverImage.description || docTitle}
                      className="h-44 w-full object-cover"
                      loading="lazy"
                    />
                    <figcaption className="flex flex-wrap items-center justify-between gap-2 border-t border-neutral-200/70 bg-white px-3 py-1.5 text-[11px] text-neutral-500">
                      <span>Crédit : {coverImage.auteur}</span>
                      {coverImage.licenceUrl ? (
                        <a
                          href={coverImage.licenceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="underline decoration-neutral-300 underline-offset-2 hover:text-neutral-900"
                        >
                          {coverImage.licence}
                        </a>
                      ) : (
                        <span>{coverImage.licence}</span>
                      )}
                    </figcaption>
                  </figure>
                )}

                {/* Métadonnées de page style Notion */}
                <div className="flex flex-wrap items-center gap-3 text-xs text-neutral-400">
                  <span className="inline-flex items-center gap-1.5 text-neutral-500">
                    <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                    Atelier éditorial
                  </span>
                  <span>·</span>
                  <span>{wordCount} mots</span>
                  <span>·</span>
                  <span>{documentText.length} caractères</span>
                  {result && (
                    <>
                      <span>·</span>
                      <span className="font-mono font-medium text-neutral-700">
                        Qualité {result.synthese.scoreQualite}/100
                      </span>
                    </>
                  )}
                </div>

                {/* Callout Anticipation (Règle #2) style Notion */}
                {result?.avertissementAnticipation && (
                  <div
                    role="note"
                    className="flex items-start gap-2.5 rounded-xl border border-violet-200/80 bg-violet-50/50 px-3.5 py-2.5 text-xs leading-relaxed text-violet-950"
                  >
                    <AlertTriangle
                      className="mt-0.5 h-4 w-4 shrink-0 text-violet-600"
                      aria-hidden="true"
                    />
                    <div>
                      <span className="font-semibold">Distinction Réel / Anticipation — </span>
                      {result.avertissementAnticipation}
                    </div>
                  </div>
                )}

                {errorMsg && (
                  <div
                    role="alert"
                    className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50/70 px-3.5 py-2.5 text-xs text-rose-900"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                {/* Zone d'édition sans bordure lourde */}
                <label htmlFor="doc-editor" className="sr-only">
                  Contenu du document
                </label>
                <textarea
                  id="doc-editor"
                  value={documentText}
                  onChange={(e) => setDocumentText(e.target.value)}
                  rows={isEmbed ? 7 : 16}
                  placeholder="Commencez à écrire, importez un fichier (.md, .txt, .json) ou choisissez une fiche du musée dans la barre latérale…"
                  className="w-full resize-y border-0 bg-transparent p-0 text-[15px] leading-[1.75] text-[#191919] placeholder:text-neutral-300 focus:outline-none"
                />
              </div>
            </div>

            {/* Barre de commande Notion AI flottante en bas du canvas */}
            <div className="shrink-0 border-t border-neutral-100 bg-white/95 px-4 py-3 sm:px-8">
              <div className="mx-auto max-w-2xl space-y-2">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void runAgents("complet", instruction);
                  }}
                  className="flex items-center gap-2 rounded-2xl border border-neutral-200 bg-white px-3 py-2 shadow-[0_2px_16px_rgba(0,0,0,0.05)] transition focus-within:border-neutral-400"
                >
                  <Sparkles className="h-4 w-4 shrink-0 text-neutral-400" aria-hidden="true" />
                  <label htmlFor="instruction-input" className="sr-only">
                    Instruction en langage naturel pour DocAgent
                  </label>
                  <input
                    id="instruction-input"
                    type="text"
                    value={instruction}
                    onChange={(e) => setInstruction(e.target.value)}
                    disabled={isRunning}
                    placeholder="Demander à DocAgent… (ex. « simplifie pour un enfant », « corrige les dates »)"
                    className="flex-1 bg-transparent text-xs text-neutral-900 placeholder:text-neutral-400 focus:outline-none sm:text-[13px]"
                  />
                  <button
                    type="submit"
                    disabled={isRunning || !instruction.trim()}
                    aria-label="Envoyer la demande à DocAgent"
                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-neutral-900 text-white transition hover:bg-neutral-800 disabled:opacity-30"
                  >
                    {isRunning ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                </form>

                {/* Raccourcis pill */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={isRunning}
                    onClick={() => void runAgents("complet")}
                    className="inline-flex items-center gap-1 rounded-full bg-neutral-900 px-3 py-1 text-[11px] font-medium text-white transition hover:bg-neutral-800 disabled:opacity-40"
                  >
                    <Sparkles className="h-3 w-3" aria-hidden="true" />
                    Analyse complète
                  </button>
                  {(
                    [
                      { mode: "correction", label: "Corriger" },
                      { mode: "verification", label: "Vérifier cohérence" },
                      { mode: "simplification", label: "Simplifier" },
                      { mode: "synthese", label: "Synthétiser" },
                    ] as { mode: RunMode; label: string }[]
                  ).map((item) => (
                    <button
                      key={item.mode}
                      type="button"
                      disabled={isRunning}
                      onClick={() => void runAgents(item.mode)}
                      className="rounded-full border border-neutral-200 bg-white px-2.5 py-1 text-[11px] font-medium text-neutral-600 transition hover:border-neutral-300 hover:bg-neutral-50 hover:text-neutral-900 disabled:opacity-40"
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </main>

          {/* =============================================================== */}
          {/* INSPECTEUR MULTI-AGENTS (Droite)                                */}
          {/* =============================================================== */}
          <aside
            aria-label="Inspecteur multi-agents DocAgent"
            className={`flex flex-col border-t border-neutral-200/80 bg-[#fafafa] ${
              isEmbed
                ? "shrink-0"
                : "shrink-0 lg:w-[440px] lg:border-l lg:border-t-0 xl:w-[490px]"
            }`}
          >
            {/* En-tête inspecteur : 4 agents + onglets segmentés */}
            <div className="space-y-3 border-b border-neutral-200/80 bg-white/70 p-3.5">
              <AgentPipelineBar traces={result?.traces ?? []} isRunning={isRunning} />

              <div
                role="tablist"
                aria-label="Vues des résultats DocAgent"
                className="grid grid-cols-4 gap-1 rounded-lg bg-neutral-100 p-1"
              >
                {(
                  [
                    { id: "diff", label: "Diff", count: result?.propositions.length },
                    { id: "anomalies", label: "Anomalies", count: result?.anomalies.length },
                    { id: "synthese", label: "Synthèse" },
                    { id: "chat", label: "Agents" },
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
                      className={`inline-flex items-center justify-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium transition ${
                        selected
                          ? "bg-white text-neutral-950 shadow-2xs"
                          : "text-neutral-500 hover:text-neutral-800"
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
            </div>

            {/* Contenu scrollable de l'inspecteur */}
            <div
              className={isEmbed ? "p-4" : "p-4 lg:flex-1 lg:overflow-y-auto"}
              aria-live="polite"
            >
              {isRunning ? (
                <div
                  className={`flex flex-col items-center justify-center gap-3 text-center ${
                    isEmbed ? "py-10" : "py-20"
                  }`}
                >
                  <Loader2 className="h-6 w-6 animate-spin text-neutral-700" aria-hidden="true" />
                  <p className="text-xs font-medium text-neutral-900">
                    Orchestration des 4 agents en cours…
                  </p>
                  <p className="max-w-xs text-[11px] leading-relaxed text-neutral-500">
                    Analyseur → Vérificateur API Musée → Rédacteur &amp; Synthétiseur en parallèle.
                  </p>
                </div>
              ) : !result ? (
                <div
                  className={`flex flex-col items-center justify-center gap-2.5 text-center ${
                    isEmbed ? "py-10" : "py-20"
                  }`}
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-neutral-200 bg-white text-neutral-700 shadow-2xs">
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <p className="text-sm font-semibold tracking-tight text-neutral-900">
                    Prêt à analyser votre document
                  </p>
                  <p className="max-w-xs text-xs leading-relaxed text-neutral-500">
                    Cliquez sur <strong>Analyse complète</strong> ou tapez une demande en bas du
                    document pour lancer les 4 agents.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Réponse directe de l'assistant */}
                  <div className="rounded-xl border border-neutral-200 bg-white p-3 text-xs leading-relaxed text-neutral-700">
                    <div className="mb-1 flex items-center justify-between text-[11px] text-neutral-400">
                      <span className="font-semibold text-neutral-900">DocAgent</span>
                      <span className="font-mono">
                        {(result.dureeTotaleMs / 1000).toFixed(1)}s · {result.modele}
                      </span>
                    </div>
                    <p>{result.reponseAssistant}</p>
                  </div>

                  {/* TAB 1 : DIFF */}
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

                  {/* TAB 2 : ANOMALIES */}
                  {activeTab === "anomalies" && (
                    <div className="space-y-3">
                      {result.inventionsConsultees.length > 0 && (
                        <div className="rounded-xl border border-neutral-200 bg-white p-3">
                          <div className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
                            Croisement API Musée ({result.inventionsConsultees.length})
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {result.inventionsConsultees.map((inv) => (
                              <span
                                key={inv.id}
                                className="inline-flex items-center gap-1.5 rounded-md border border-neutral-200 bg-neutral-50 px-2 py-0.5 text-[11px] text-neutral-800"
                              >
                                <span
                                  className={`h-1.5 w-1.5 rounded-full ${
                                    inv.nature === "anticipation"
                                      ? "bg-violet-500"
                                      : "bg-emerald-500"
                                  }`}
                                  aria-hidden="true"
                                />
                                <span className="font-mono text-[10px] text-neutral-500">
                                  {inv.annee}
                                </span>
                                {inv.titre}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {result.anomalies.length === 0 ? (
                        <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 text-xs text-emerald-900">
                          Aucune incohérence ou information manquante critique détectée.
                        </div>
                      ) : (
                        <ul className="space-y-2">
                          {result.anomalies.map((ano) => (
                            <li
                              key={ano.id}
                              className="rounded-xl border border-neutral-200 bg-white p-3 text-xs"
                            >
                              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1.5">
                                <div className="flex items-center gap-1.5">
                                  <SeverityPill gravite={ano.gravite} />
                                  <span className="font-mono text-[10px] text-neutral-400">
                                    {ano.type}
                                  </span>
                                </div>
                                {ano.referenceMuseeId && (
                                  <span className="font-mono text-[10px] text-neutral-500">
                                    {ano.referenceMuseeId}
                                  </span>
                                )}
                              </div>
                              <div className="font-semibold text-neutral-900">{ano.titre}</div>
                              <p className="mt-1 leading-relaxed text-neutral-600">
                                {ano.explication}
                              </p>
                              {ano.extrait && (
                                <blockquote className="mt-2 border-l-2 border-neutral-200 pl-2.5 text-[11px] italic text-neutral-500">
                                  « {ano.extrait} »
                                </blockquote>
                              )}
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

                  {/* TAB 3 : SYNTHÈSE */}
                  {activeTab === "synthese" && (
                    <div className="space-y-3 text-xs">
                      <div className="flex items-start justify-between gap-3 rounded-xl border border-neutral-200 bg-white p-3.5">
                        <div>
                          <h3 className="text-sm font-semibold tracking-tight text-neutral-900">
                            {result.synthese.titre}
                          </h3>
                          <p className="mt-1 leading-relaxed text-neutral-600">
                            {result.synthese.resumeExecutif}
                          </p>
                        </div>
                        <div className="shrink-0 rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-1.5 text-center">
                          <div className="font-mono text-lg font-bold text-neutral-900">
                            {result.synthese.scoreQualite}
                          </div>
                          <div className="text-[10px] text-neutral-500">/100</div>
                        </div>
                      </div>

                      {result.synthese.pointsCles.length > 0 && (
                        <div className="rounded-xl border border-neutral-200 bg-white p-3.5">
                          <h4 className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
                            Points clés
                          </h4>
                          <ul className="space-y-1.5 text-neutral-700">
                            {result.synthese.pointsCles.map((pt, i) => (
                              <li key={i} className="flex items-start gap-2">
                                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-neutral-400" />
                                <span>{pt}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      <div className="grid grid-cols-2 gap-2">
                        {[
                          { label: "Dates", values: result.synthese.entites.dates },
                          { label: "Acteurs", values: result.synthese.entites.acteurs },
                          { label: "Lieux", values: result.synthese.entites.lieux },
                          { label: "Mots-clés", values: result.synthese.entites.motsCles },
                        ].map((g) => (
                          <div
                            key={g.label}
                            className="rounded-xl border border-neutral-200 bg-white p-2.5"
                          >
                            <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
                              {g.label}
                            </div>
                            <div className="flex flex-wrap gap-1">
                              {g.values.length > 0 ? (
                                g.values.map((v, i) => (
                                  <span
                                    key={i}
                                    className="rounded bg-neutral-100 px-1.5 py-0.5 text-[11px] text-neutral-700"
                                  >
                                    {v}
                                  </span>
                                ))
                              ) : (
                                <span className="text-neutral-300">—</span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>

                      {result.synthese.sections.length > 0 && (
                        <div className="space-y-2">
                          {result.synthese.sections.map((sec, i) => (
                            <div
                              key={i}
                              className="rounded-xl border border-neutral-200 bg-white p-3"
                            >
                              <div className="font-semibold text-neutral-900">{sec.titre}</div>
                              <p className="mt-1 leading-relaxed text-neutral-600">{sec.contenu}</p>
                            </div>
                          ))}
                        </div>
                      )}

                      {result.synthese.recommandations.length > 0 && (
                        <div className="rounded-xl border border-neutral-200 bg-white p-3">
                          <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
                            Recommandations
                          </div>
                          <ul className="space-y-1 text-neutral-700">
                            {result.synthese.recommandations.map((rec, i) => (
                              <li key={i}>• {rec}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}

                  {/* TAB 4 : AGENTS & CHAT */}
                  {activeTab === "chat" && (
                    <div className="space-y-3 text-xs">
                      <ul className="space-y-2">
                        {result.traces.map((tr) => (
                          <li
                            key={tr.agent}
                            className="rounded-xl border border-neutral-200 bg-white p-3"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-semibold text-neutral-900">{tr.nom}</span>
                              <span className="font-mono text-[10px] text-neutral-400">
                                {tr.dureeMs} ms
                              </span>
                            </div>
                            <p className="mt-1 text-neutral-600">{tr.resume}</p>
                            <ul className="mt-1.5 space-y-0.5 text-[11px] text-neutral-500">
                              {tr.details.map((d, i) => (
                                <li key={i}>— {d}</li>
                              ))}
                            </ul>
                          </li>
                        ))}
                      </ul>

                      {chatHistory.length > 0 && (
                        <div className="space-y-1.5 pt-2">
                          <div className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
                            Historique
                          </div>
                          {chatHistory.map((turn, idx) => (
                            <div
                              key={idx}
                              className={`rounded-xl px-3 py-2 text-xs ${
                                turn.role === "user"
                                  ? "ml-6 bg-neutral-900 text-white"
                                  : "mr-6 border border-neutral-200 bg-white text-neutral-700"
                              }`}
                            >
                              <div className="mb-0.5 text-[10px] opacity-60">
                                {turn.role === "user" ? "Vous" : "DocAgent"} · {turn.timestamp}
                              </div>
                              <div>{turn.content}</div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
