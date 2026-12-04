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
import { DocAgentMascot } from "./DocAgentMascot";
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
    dot: "bg-[#1f5f3f]",
    badge: "border-[#1f5f3f]/30 bg-[#eef7f1] text-[#1f5f3f]",
  },
  anticipation: {
    label: "Anticipation · Fiction",
    dot: "bg-[#5b2a86]",
    badge: "border-[#5b2a86]/35 bg-[#e7aaff]/35 text-[#1b1b1b]",
  },
  mixte: {
    label: "Mixte · Réel + Fiction",
    dot: "bg-amber-700",
    badge: "border-amber-700/30 bg-[#fff8e6] text-amber-900",
  },
  indeterminee: {
    label: "Nature à qualifier",
    dot: "bg-[#8c877e]",
    badge: "border-[#d8d4cc] bg-[#f3f1ed] text-[#555555]",
  },
};

function SeverityPill({ gravite }: { gravite: DocumentIssue["gravite"] }) {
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
      className={`flex w-full bg-[#faf8f4] text-[#1b1b1b] ${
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
      {/* 1. SIDEBAR ÉDITORIALE (Bibliothèque du Musée & Documents)           */}
      {/* =================================================================== */}
      {sidebarOpen && !isEmbed && (
        <aside
          aria-label="Navigation et bibliothèque du musée"
          className="hidden w-64 shrink-0 flex-col border-r border-[#d8d4cc] bg-[#faf8f4] md:flex"
        >
          {/* En-tête marque */}
          <div className="flex h-12 items-center justify-between border-b border-[#d8d4cc] bg-[#fffcf8] px-3.5">
            <div className="flex items-center gap-2">
              <DocAgentMascot size={24} className="shrink-0" />
              <span className="font-serif text-xl italic tracking-tight text-[#1b1b1b]">
                DocAgent
              </span>
              <span className="rounded-[2px] border border-[#d8d4cc] bg-[#faf8f4] px-1.5 py-0.5 font-mono text-[9px] font-medium uppercase text-[#555555]">
                Atelier
              </span>
            </div>
            <span
              title={
                catalogue?.connecte
                  ? `API Musée connectée (${catalogue.inventions.length} fiches)`
                  : "API Musée hors ligne"
              }
              className={`h-2 w-2 rounded-full ${
                catalogue?.connecte ? "bg-[#1f5f3f]" : "bg-amber-600"
              }`}
            />
          </div>

          {/* Actions rapides */}
          <div className="space-y-0.5 border-b border-[#d8d4cc]/70 p-2">
            <button
              type="button"
              onClick={() => {
                setDocumentText("# Nouveau document\n\n");
                setActiveDocId(undefined);
                setCoverImage(null);
                setResult(null);
              }}
              className="flex w-full items-center gap-2 rounded-[2px] px-2.5 py-1.5 text-xs font-medium text-[#1b1b1b] transition hover:bg-[#f3f1ed]"
            >
              <FilePlus2 className="h-3.5 w-3.5 text-[#555555]" aria-hidden="true" />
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
              className="flex w-full items-center gap-2 rounded-[2px] px-2.5 py-1.5 text-xs font-medium text-[#1b1b1b] transition hover:bg-[#f3f1ed]"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#555555]" aria-hidden="true" />
              Brouillon de démo
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex w-full items-center gap-2 rounded-[2px] px-2.5 py-1.5 text-xs font-medium text-[#1b1b1b] transition hover:bg-[#f3f1ed]"
            >
              <Upload className="h-3.5 w-3.5 text-[#555555]" aria-hidden="true" />
              Importer (.md, .txt, .json)
            </button>
          </div>

          {/* Recherche bibliothèque */}
          <div className="px-2.5 pb-2 pt-2.5">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#8c877e]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={sidebarQuery}
                onChange={(e) => setSidebarQuery(e.target.value)}
                placeholder="Filtrer le musée…"
                aria-label="Filtrer les fiches du musée"
                className="w-full rounded-[2px] border border-[#d8d4cc] bg-white py-1.5 pl-8 pr-2.5 text-xs text-[#1b1b1b] placeholder:text-[#8c877e] focus:border-[#1b1b1b] focus:outline-none"
              />
            </div>
          </div>

          {/* Arborescence Musée */}
          <div className="flex-1 overflow-y-auto px-2 pb-4">
            {!catalogue?.connecte ? (
              <p className="px-2.5 py-2 text-[11px] leading-relaxed text-[#555555]">
                API du musée hors ligne. Lancez <code className="font-mono">site/</code> sur le port
                3000 pour charger les fiches.
              </p>
            ) : (
              <div className="space-y-4">
                {catalogue.parcours.length > 0 && !sidebarQuery && (
                  <div>
                    <div className="px-2.5 py-1 font-serif text-[11px] uppercase tracking-[0.14em] text-[#555555]">
                      Parcours guidés
                    </div>
                    <ul className="space-y-0.5">
                      {catalogue.parcours.map((p) => (
                        <li key={p.id}>
                          <button
                            type="button"
                            disabled={loadingMuseeDoc}
                            onClick={() => void loadFromMusee("parcours", p.id)}
                            className="flex w-full items-center gap-2 rounded-[2px] px-2.5 py-1.5 text-left text-xs text-[#1b1b1b] transition hover:bg-[#f3f1ed]"
                          >
                            <Compass
                              className="h-3.5 w-3.5 shrink-0 text-[#555555]"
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
                  <div className="flex items-center justify-between px-2.5 py-1 font-serif text-[11px] uppercase tracking-[0.14em] text-[#555555]">
                    <span>Fiches du musée</span>
                    <span className="font-mono text-[10px]">{catalogue.inventions.length}</span>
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
                            className={`flex w-full items-center justify-between gap-2 rounded-[2px] px-2.5 py-1.5 text-left text-xs transition ${
                              isActive
                                ? "bg-[#1b1b1b] font-medium text-[#faf8f4]"
                                : "text-[#1b1b1b] hover:bg-[#f3f1ed]"
                            }`}
                          >
                            <span className="flex min-w-0 items-center gap-1.5">
                              <span
                                className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                                  inv.nature === "anticipation"
                                    ? isActive
                                      ? "bg-[#e7aaff]"
                                      : "bg-[#5b2a86]"
                                    : isActive
                                      ? "bg-[#d1ffaa]"
                                      : "bg-[#1f5f3f]"
                                }`}
                                title={inv.nature}
                                aria-hidden="true"
                              />
                              <span className="truncate">{inv.titre}</span>
                            </span>
                            <span
                              className={`shrink-0 font-serif text-xs italic ${
                                isActive ? "text-[#d8d4cc]" : "text-[#555555]"
                              }`}
                            >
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

          <div className="border-t border-[#d8d4cc] px-3.5 py-2.5 font-serif text-xs italic text-[#555555]">
            Musée des réussites · 2006–2046
          </div>
        </aside>
      )}

      {/* =================================================================== */}
      {/* 2. ZONE PRINCIPALE (Topbar + Canvas Éditorial + Panneau IA droite)  */}
      {/* =================================================================== */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar éditoriale */}
        <header className="sticky top-0 z-20 flex h-12 shrink-0 items-center justify-between gap-2 border-b border-[#d8d4cc] bg-[#fffcf8]/95 px-3 backdrop-blur-sm sm:px-4">
          <div className="flex min-w-0 items-center gap-2">
            {!isEmbed && (
              <button
                type="button"
                onClick={() => setSidebarOpen((v) => !v)}
                aria-label="Afficher ou masquer la barre latérale"
                className="hidden rounded-[2px] p-1.5 text-[#555555] transition hover:bg-[#f3f1ed] hover:text-[#1b1b1b] md:inline-flex"
              >
                <PanelLeft className="h-4 w-4" aria-hidden="true" />
              </button>
            )}

            <nav aria-label="Fil d'Ariane" className="flex min-w-0 items-center gap-1.5 text-xs">
              <span className="hidden font-serif text-sm italic text-[#555555] sm:inline">
                Musée
              </span>
              <ChevronRight className="hidden h-3.5 w-3.5 text-[#d8d4cc] sm:inline" aria-hidden="true" />
              <span className="truncate font-medium text-[#1b1b1b]">{docTitle}</span>
            </nav>

            {natureMeta && (
              <span
                className={`hidden items-center gap-1.5 rounded-[2px] border px-2 py-0.5 text-[11px] font-medium xl:inline-flex ${natureMeta.badge}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${natureMeta.dot}`} aria-hidden="true" />
                {natureMeta.label}
              </span>
            )}
          </div>

          {/* Actions d'export éditoriales */}
          <div className="flex shrink-0 items-center gap-1">
            {isEmbed && (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1 rounded-[2px] px-2 py-1 text-xs font-medium text-[#555555] transition hover:bg-[#f3f1ed] hover:text-[#1b1b1b]"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                Importer
              </button>
            )}
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1 rounded-[2px] px-2 py-1 text-xs font-medium text-[#555555] transition hover:bg-[#f3f1ed] hover:text-[#1b1b1b]"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#1f5f3f]" aria-hidden="true" />
                  Copié
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Copier</span>
                </>
              )}
            </button>

            <div className="mx-1 h-4 w-px bg-[#d8d4cc]" aria-hidden="true" />

            <button
              type="button"
              onClick={() => exportMarkdown(documentText, result)}
              title="Exporter en Markdown (.md)"
              className="inline-flex items-center gap-1 rounded-[2px] px-2 py-1 text-xs font-medium text-[#555555] transition hover:bg-[#f3f1ed] hover:text-[#1b1b1b]"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              .md
            </button>
            <button
              type="button"
              onClick={() => exportJson(documentText, result)}
              title="Exporter en JSON structuré (.json)"
              className="inline-flex items-center gap-1 rounded-[2px] px-2 py-1 text-xs font-medium text-[#555555] transition hover:bg-[#f3f1ed] hover:text-[#1b1b1b]"
            >
              <FileCode2 className="h-3.5 w-3.5" aria-hidden="true" />
              .json
            </button>
            <button
              type="button"
              onClick={() => exportHtmlReport(documentText, result)}
              title="Exporter en rapport HTML imprimable"
              className="inline-flex items-center gap-1 rounded-[2px] border border-[#1b1b1b] bg-[#1b1b1b] px-2.5 py-1 text-xs font-medium text-[#faf8f4] transition hover:bg-white hover:text-[#1b1b1b]"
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
                  <figure className="overflow-hidden rounded-[2px] border border-[#d8d4cc] bg-[#faf8f4]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={coverImage.url}
                      alt={coverImage.description || docTitle}
                      className="h-44 w-full object-cover"
                      loading="lazy"
                    />
                    <figcaption className="flex flex-wrap items-center justify-between gap-2 border-t border-[#d8d4cc] bg-[#faf8f4] px-3.5 py-2 text-[11px] text-[#555555]">
                      <span>Crédit : {coverImage.auteur}</span>
                      {coverImage.licenceUrl ? (
                        <a
                          href={coverImage.licenceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="underline decoration-[#d8d4cc] underline-offset-2 transition hover:text-[#b3261e] hover:decoration-[#b3261e]"
                        >
                          {coverImage.licence}
                        </a>
                      ) : (
                        <span>{coverImage.licence}</span>
                      )}
                    </figcaption>
                  </figure>
                )}

                {/* Métadonnées de page */}
                <div className="flex flex-wrap items-center gap-3 border-b border-[#d8d4cc]/70 pb-3 text-xs text-[#555555]">
                  <span className="inline-flex items-center gap-1.5 font-serif text-sm italic text-[#1b1b1b]">
                    <BookOpen className="h-3.5 w-3.5 text-[#555555]" aria-hidden="true" />
                    Atelier éditorial
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{wordCount} mots</span>
                  <span aria-hidden="true">·</span>
                  <span>{documentText.length} caractères</span>
                  {result && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-serif text-sm italic text-[#1b1b1b]">
                        Qualité {result.synthese.scoreQualite}/100
                      </span>
                    </>
                  )}
                </div>

                {/* Callout Anticipation (Règle #2) */}
                {result?.avertissementAnticipation && (
                  <div
                    role="note"
                    className="flex items-start gap-2.5 rounded-[2px] border-l-2 border-[#5b2a86] bg-[#e7aaff]/35 px-3.5 py-2.5 text-xs leading-relaxed text-[#1b1b1b]"
                  >
                    <AlertTriangle
                      className="mt-0.5 h-4 w-4 shrink-0 text-[#5b2a86]"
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
                    className="flex items-center gap-2 rounded-[2px] border-l-2 border-[#b3261e] bg-[#fdf2f1] px-3.5 py-2.5 text-xs text-[#8c1d18]"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0 text-[#b3261e]" aria-hidden="true" />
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
                  className="w-full resize-y border-0 bg-transparent p-0 text-[15px] leading-[1.78] text-[#1b1b1b] placeholder:text-[#8c877e] focus:outline-none"
                />
              </div>
            </div>

            {/* Barre de commande éditoriale en bas du canvas */}
            <div className="shrink-0 border-t border-[#d8d4cc] bg-[#faf8f4] px-4 py-3 sm:px-8">
              <div className="mx-auto max-w-2xl space-y-2.5">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void runAgents("complet", instruction);
                  }}
                  className="flex items-center gap-2 rounded-[2px] border border-[#d8d4cc] bg-white px-3 py-2 transition focus-within:border-[#1b1b1b]"
                >
                  <Sparkles className="h-4 w-4 shrink-0 text-[#555555]" aria-hidden="true" />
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
                    className="flex-1 bg-transparent text-xs text-[#1b1b1b] placeholder:text-[#8c877e] focus:outline-none sm:text-[13px]"
                  />
                  <button
                    type="submit"
                    disabled={isRunning || !instruction.trim()}
                    aria-label="Envoyer la demande à DocAgent"
                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[2px] border border-[#1b1b1b] bg-[#1b1b1b] text-[#faf8f4] transition hover:bg-white hover:text-[#1b1b1b] disabled:opacity-30"
                  >
                    {isRunning ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                </form>

                {/* Raccourcis éditoriaux */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={isRunning}
                    onClick={() => void runAgents("complet")}
                    className="inline-flex items-center gap-1 rounded-[2px] border border-[#1b1b1b] bg-[#1b1b1b] px-3 py-1 text-[11px] font-medium text-[#faf8f4] transition hover:bg-white hover:text-[#1b1b1b] disabled:opacity-40"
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
                      className="rounded-[2px] border border-[#d8d4cc] bg-white px-2.5 py-1 text-[11px] font-medium text-[#1b1b1b] transition hover:border-[#1b1b1b] hover:bg-[#f3f1ed] disabled:opacity-40"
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
            className={`flex flex-col border-t border-[#d8d4cc] bg-[#faf8f4] ${
              isEmbed
                ? "shrink-0"
                : "shrink-0 lg:w-[440px] lg:border-l lg:border-t-0 xl:w-[490px]"
            }`}
          >
            {/* En-tête inspecteur : 4 agents + onglets */}
            <div className="space-y-3 border-b border-[#d8d4cc] bg-[#fffcf8] p-3.5">
              <AgentPipelineBar traces={result?.traces ?? []} isRunning={isRunning} />

              <div
                role="tablist"
                aria-label="Vues des résultats DocAgent"
                className="grid grid-cols-4 gap-1 rounded-[2px] border border-[#d8d4cc] bg-[#f3f1ed] p-1"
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
                      className={`inline-flex items-center justify-center gap-1 rounded-[2px] px-2 py-1.5 text-xs font-medium transition ${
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
                  <Loader2 className="h-6 w-6 animate-spin text-[#1b1b1b]" aria-hidden="true" />
                  <p className="font-serif text-lg italic text-[#1b1b1b]">
                    Orchestration des 4 agents en cours…
                  </p>
                  <p className="max-w-xs text-[11px] leading-relaxed text-[#555555]">
                    Analyseur → Vérificateur API Musée → Rédacteur &amp; Synthétiseur en parallèle.
                  </p>
                </div>
              ) : !result ? (
                <div
                  className={`flex flex-col items-center justify-center gap-2.5 text-center ${
                    isEmbed ? "py-10" : "py-20"
                  }`}
                >
                  <div className="flex h-11 w-11 items-center justify-center">
                    <DocAgentMascot size={40} />
                  </div>
                  <p className="font-serif text-xl text-[#1b1b1b]">
                    Prêt à analyser <em className="italic">votre document</em>
                  </p>
                  <p className="max-w-xs text-xs leading-relaxed text-[#555555]">
                    Cliquez sur <strong className="font-semibold text-[#1b1b1b]">Analyse complète</strong> ou tapez une demande en bas du
                    document pour lancer les 4 agents.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Réponse directe de l'assistant */}
                  <div className="rounded-[2px] border border-[#d8d4cc] bg-white p-3.5 text-xs leading-relaxed text-[#1b1b1b]">
                    <div className="mb-1 flex items-center justify-between text-[11px] text-[#555555]">
                      <span className="inline-flex items-center gap-1.5 font-serif text-sm italic text-[#1b1b1b]">
                        <DocAgentMascot size={16} className="shrink-0" />
                        DocAgent
                      </span>
                      <span className="font-mono text-[10px]">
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
                        <div className="rounded-[2px] border border-[#d8d4cc] bg-white p-3">
                          <div className="mb-2 font-serif text-[11px] uppercase tracking-[0.14em] text-[#555555]">
                            Croisement API Musée ({result.inventionsConsultees.length})
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {result.inventionsConsultees.map((inv) => (
                              <span
                                key={inv.id}
                                className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#d8d4cc] bg-[#faf8f4] px-2 py-0.5 text-[11px] text-[#1b1b1b]"
                              >
                                <span
                                  className={`h-1.5 w-1.5 rounded-full ${
                                    inv.nature === "anticipation"
                                      ? "bg-[#5b2a86]"
                                      : "bg-[#1f5f3f]"
                                  }`}
                                  aria-hidden="true"
                                />
                                <span className="font-serif italic text-[#555555]">
                                  {inv.annee}
                                </span>
                                {inv.titre}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {result.anomalies.length === 0 ? (
                        <div className="rounded-[2px] border-l-2 border-[#1f5f3f] bg-white p-4 text-xs text-[#1f5f3f]">
                          Aucune incohérence ou information manquante critique détectée.
                        </div>
                      ) : (
                        <ul className="space-y-2">
                          {result.anomalies.map((ano) => (
                            <li
                              key={ano.id}
                              className="rounded-[2px] border border-[#d8d4cc] bg-white p-3 text-xs"
                            >
                              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1.5">
                                <div className="flex items-center gap-1.5">
                                  <SeverityPill gravite={ano.gravite} />
                                  <span className="font-mono text-[10px] text-[#555555]">
                                    {ano.type}
                                  </span>
                                </div>
                                {ano.referenceMuseeId && (
                                  <span className="font-mono text-[10px] text-[#555555]">
                                    {ano.referenceMuseeId}
                                  </span>
                                )}
                              </div>
                              <div className="font-semibold text-[#1b1b1b]">{ano.titre}</div>
                              <p className="mt-1 leading-relaxed text-[#555555]">
                                {ano.explication}
                              </p>
                              {ano.extrait && (
                                <blockquote className="mt-2 border-l-2 border-[#d8d4cc] pl-2.5 text-[11px] italic text-[#555555]">
                                  « {ano.extrait} »
                                </blockquote>
                              )}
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

                  {/* TAB 3 : SYNTHÈSE */}
                  {activeTab === "synthese" && (
                    <div className="space-y-3 text-xs">
                      <div className="flex items-start justify-between gap-3 rounded-[2px] border border-[#d8d4cc] bg-white p-3.5">
                        <div>
                          <h3 className="font-serif text-lg font-normal leading-tight text-[#1b1b1b]">
                            {result.synthese.titre}
                          </h3>
                          <p className="mt-1 leading-relaxed text-[#555555]">
                            {result.synthese.resumeExecutif}
                          </p>
                        </div>
                        <div className="shrink-0 rounded-[2px] border border-[#1b1b1b] bg-[#faf8f4] px-2.5 py-1.5 text-center">
                          <div className="font-serif text-xl italic leading-none text-[#1b1b1b]">
                            {result.synthese.scoreQualite}
                          </div>
                          <div className="text-[10px] text-[#555555]">/100</div>
                        </div>
                      </div>

                      {result.synthese.pointsCles.length > 0 && (
                        <div className="rounded-[2px] border border-[#d8d4cc] bg-white p-3.5">
                          <h4 className="mb-2 font-serif text-[11px] uppercase tracking-[0.14em] text-[#555555]">
                            Points clés
                          </h4>
                          <ul className="space-y-1.5 text-[#1b1b1b]">
                            {result.synthese.pointsCles.map((pt, i) => (
                              <li key={i} className="flex items-start gap-2">
                                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[#1b1b1b]" />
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
                            className="rounded-[2px] border border-[#d8d4cc] bg-white p-2.5"
                          >
                            <div className="mb-1.5 font-serif text-[11px] uppercase tracking-[0.14em] text-[#555555]">
                              {g.label}
                            </div>
                            <div className="flex flex-wrap gap-1">
                              {g.values.length > 0 ? (
                                g.values.map((v, i) => (
                                  <span
                                    key={i}
                                    className="rounded-[2px] border border-[#d8d4cc]/80 bg-[#faf8f4] px-1.5 py-0.5 text-[11px] text-[#1b1b1b]"
                                  >
                                    {v}
                                  </span>
                                ))
                              ) : (
                                <span className="text-[#8c877e]">—</span>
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
                              className="rounded-[2px] border border-[#d8d4cc] bg-white p-3"
                            >
                              <div className="font-serif text-base text-[#1b1b1b]">{sec.titre}</div>
                              <p className="mt-1 leading-relaxed text-[#555555]">{sec.contenu}</p>
                            </div>
                          ))}
                        </div>
                      )}

                      {result.synthese.recommandations.length > 0 && (
                        <div className="rounded-[2px] border border-[#d8d4cc] bg-white p-3">
                          <div className="mb-1.5 font-serif text-[11px] uppercase tracking-[0.14em] text-[#555555]">
                            Recommandations
                          </div>
                          <ul className="space-y-1 text-[#1b1b1b]">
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
                            className="rounded-[2px] border border-[#d8d4cc] bg-white p-3"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-semibold text-[#1b1b1b]">{tr.nom}</span>
                              <span className="font-mono text-[10px] text-[#555555]">
                                {tr.dureeMs} ms
                              </span>
                            </div>
                            <p className="mt-1 text-[#555555]">{tr.resume}</p>
                            <ul className="mt-1.5 space-y-0.5 text-[11px] text-[#555555]">
                              {tr.details.map((d, i) => (
                                <li key={i}>— {d}</li>
                              ))}
                            </ul>
                          </li>
                        ))}
                      </ul>

                      {chatHistory.length > 0 && (
                        <div className="space-y-1.5 pt-2">
                          <div className="font-serif text-[11px] uppercase tracking-[0.14em] text-[#555555]">
                            Historique
                          </div>
                          {chatHistory.map((turn, idx) => (
                            <div
                              key={idx}
                              className={`rounded-[2px] px-3 py-2 text-xs ${
                                turn.role === "user"
                                  ? "ml-6 bg-[#1b1b1b] text-[#faf8f4]"
                                  : "mr-6 border border-[#d8d4cc] bg-white text-[#1b1b1b]"
                              }`}
                            >
                              <div className="mb-0.5 text-[10px] opacity-65">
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
