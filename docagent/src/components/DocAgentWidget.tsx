"use client";

import {
  AlertCircle,
  AlertTriangle,
  ArrowUp,
  ArrowUpRight,
  BookOpen,
  Check,
  Compass,
  Copy,
  Download,
  ExternalLink,
  FileCode2,
  FileSearch,
  FileText,
  Info,
  Loader2,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { exportHtmlReport, exportJson, exportMarkdown } from "@/lib/export";
import type {
  ChatTurn,
  DocAgentRunResult,
  DocumentIssue,
  Nature,
} from "@/lib/types";
import { AgentPipelineBar } from "./AgentPipelineBar";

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

interface CoverImage {
  url: string;
  auteur: string;
  licence: string;
  licenceUrl?: string;
  description?: string;
}

interface MuseeCatalogue {
  apiUrl: string;
  connecte: boolean;
  inventions: CatalogueItem[];
  parcours: ParcoursItem[];
}

type WidgetTab = "synthese" | "coherence" | "echanges";

function SeverityBadge({ gravite }: { gravite: DocumentIssue["gravite"] }) {
  if (gravite === "critique") {
    return (
      <span className="inline-flex items-center gap-1 rounded border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-[10px] font-medium text-rose-800">
        <AlertCircle className="h-3 w-3" aria-hidden="true" />
        Critique
      </span>
    );
  }
  if (gravite === "moyenne") {
    return (
      <span className="inline-flex items-center gap-1 rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-900">
        <AlertTriangle className="h-3 w-3" aria-hidden="true" />
        Attention
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded border border-neutral-200 bg-neutral-100 px-1.5 py-0.5 text-[10px] font-medium text-neutral-700">
      <Info className="h-3 w-3" aria-hidden="true" />
      Info
    </span>
  );
}

export function DocAgentWidget() {
  const searchParams = useSearchParams();
  const initialInventionId = searchParams.get("invention") || undefined;
  const siteOrigin = searchParams.get("site") || "https://musee-git-clode.vercel.app";

  const [catalogue, setCatalogue] = useState<MuseeCatalogue | null>(null);
  const [selectedId, setSelectedId] = useState<string>(initialInventionId ?? "");
  const [documentText, setDocumentText] = useState<string>("");
  const [coverImage, setCoverImage] = useState<CoverImage | null>(null);
  const [loadingDoc, setLoadingDoc] = useState<boolean>(false);

  const [question, setQuestion] = useState<string>("");
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<DocAgentRunResult | null>(null);
  const [activeTab, setActiveTab] = useState<WidgetTab>("synthese");
  const [chatHistory, setChatHistory] = useState<ChatTurn[]>([]);
  const [copied, setCopied] = useState<boolean>(false);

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
            apiUrl: "",
            connecte: false,
            inventions: [],
            parcours: [],
          });
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const loadInvention = useCallback(async (id: string) => {
    if (!id) {
      setSelectedId("");
      setDocumentText("");
      setCoverImage(null);
      setResult(null);
      return;
    }
    setLoadingDoc(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/musee?type=invention&id=${encodeURIComponent(id)}`);
      const data = (await res.json()) as {
        document?: string;
        coverImage?: CoverImage | null;
        erreur?: string;
      };
      if (!res.ok || !data.document) {
        throw new Error(data.erreur || "Impossible de charger cette fiche.");
      }
      setSelectedId(id);
      setDocumentText(data.document);
      setCoverImage(data.coverImage ?? null);
      setResult(null);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : "Erreur de chargement.");
    } finally {
      setLoadingDoc(false);
    }
  }, []);

  useEffect(() => {
    if (initialInventionId) {
      void loadInvention(initialInventionId);
    }
  }, [initialInventionId, loadInvention]);

  const currentInvention = useMemo(
    () => catalogue?.inventions.find((i) => i.id === selectedId) ?? null,
    [catalogue, selectedId],
  );

  const buildContextDocument = () => {
    if (documentText.trim().length >= 10) return documentText.trim();
    const sallesResume =
      "Salles du musée : Numérique & IA, Conquête spatiale, Santé & vivant, Grandes découvertes, Planète & énergie, L'atelier des inventeurs (Concours Lépine).";
    const parcoursResume = (catalogue?.parcours ?? [])
      .map((p) => `- ${p.titre} (${p.duree_min} min, public : ${p.public})`)
      .join("\n");
    return [
      "# Guide de navigation — Musée des réussites de l'Humanité (2006-2046)",
      sallesResume,
      "Pages disponibles : Frise 2006-2026 (index.html), Salles (salles.html), Visites guidées (parcours.html), Expositions (expositions.html), Le futur 2027-2046 — anticipation/fiction (futur.html).",
      parcoursResume ? `Parcours disponibles :\n${parcoursResume}` : "",
    ]
      .filter(Boolean)
      .join("\n\n");
  };

  const runAction = async (
    mode: "complet" | "verification" | "synthese" | "simplification",
    customInstruction: string,
    targetTab: WidgetTab,
  ) => {
    setIsRunning(true);
    setErrorMsg(null);
    const docToAnalyze = buildContextDocument();

    try {
      const res = await fetch("/api/docagent/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          document: docToAnalyze,
          instruction: customInstruction,
          mode,
          inventionId: selectedId || undefined,
          historique: chatHistory.slice(-6),
        }),
      });

      const data = (await res.json()) as DocAgentRunResult & { erreur?: string };
      if (!res.ok) {
        throw new Error(data.erreur || "Erreur lors de l'analyse.");
      }

      setResult(data);
      setActiveTab(targetTab);

      const now = new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
      setChatHistory((prev) => [
        ...prev,
        { role: "user", content: customInstruction, timestamp: now },
        { role: "assistant", content: data.reponseAssistant, timestamp: now },
      ]);
      setQuestion("");
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : "Erreur inattendue.");
    } finally {
      setIsRunning(false);
    }
  };

  const handleCopySynthesis = async () => {
    if (!result) return;
    const text = [
      `# ${result.synthese.titre}`,
      `Nature : ${result.natureDetectee}`,
      "",
      result.synthese.resumeExecutif,
      "",
      ...result.synthese.pointsCles.map((p) => `- ${p}`),
    ].join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setErrorMsg("Copie refusée par le navigateur.");
    }
  };

  const fullStudioUrl = `/${selectedId ? `?invention=${encodeURIComponent(selectedId)}` : ""}`;

  return (
    <div className="flex h-screen flex-col bg-[#fafafa] text-[#191919]">
      {/* En-tête compact + contexte de l'événement */}
      <header className="shrink-0 space-y-2.5 border-b border-neutral-200/80 bg-white px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-neutral-900 text-[11px] font-bold text-white">
              D
            </span>
            <div>
              <h1 className="text-xs font-semibold tracking-tight text-neutral-900">
                Assistant du Musée · DocAgent
              </h1>
              <p className="text-[11px] text-neutral-500">
                Analyser · Vérifier la cohérence · Exploiter &amp; naviguer
              </p>
            </div>
          </div>

          <a
            href={fullStudioUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-md border border-neutral-200 bg-white px-2 py-1 text-[11px] font-medium text-neutral-700 transition hover:bg-neutral-50 hover:text-neutral-950"
          >
            Atelier édition
            <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
          </a>
        </div>

        {/* Sélecteur d'événement ou fiche courante */}
        <div className="flex items-center gap-2">
          <BookOpen className="h-3.5 w-3.5 shrink-0 text-neutral-400" aria-hidden="true" />
          <label htmlFor="widget-invention-select" className="sr-only">
            Choisir un événement du musée à explorer
          </label>
          <select
            id="widget-invention-select"
            value={selectedId}
            disabled={loadingDoc || !catalogue?.connecte}
            onChange={(e) => void loadInvention(e.target.value)}
            className="w-full rounded-lg border border-neutral-200 bg-[#fbfbfa] px-2.5 py-1.5 text-xs text-neutral-900 focus:border-neutral-400"
          >
            <option value="">Navigation générale du musée (choisir un événement…)</option>
            {(catalogue?.inventions ?? []).map((inv) => (
              <option key={inv.id} value={inv.id}>
                {inv.annee} · {inv.titre} ({inv.nature === "anticipation" ? "Fiction" : "Historique"})
              </option>
            ))}
          </select>
        </div>

        {/* Mini-carte visuelle si un événement est sélectionné */}
        {currentInvention && (
          <div className="flex items-center gap-2.5 rounded-xl border border-neutral-200/80 bg-[#fbfbfa] p-2">
            {coverImage && (
              // eslint-disable-next-line @next/next/img-element
              <img
                src={coverImage.url}
                alt={coverImage.description || currentInvention.titre}
                className="h-12 w-16 shrink-0 rounded-lg object-cover"
              />
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-[10px] text-neutral-500">
                  {currentInvention.annee}
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                    currentInvention.nature === "anticipation"
                      ? "bg-violet-100 text-violet-900"
                      : "bg-emerald-100 text-emerald-900"
                  }`}
                >
                  {currentInvention.nature === "anticipation"
                    ? "Anticipation (fiction)"
                    : "Historique"}
                </span>
              </div>
              <div className="truncate text-xs font-semibold text-neutral-900">
                {currentInvention.titre}
              </div>
              {coverImage && (
                <div className="truncate text-[10px] text-neutral-400">
                  Photo : {coverImage.auteur} ({coverImage.licence})
                </div>
              )}
            </div>
          </div>
        )}

        {/* Les 3 piliers mis en avant dans le widget */}
        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            disabled={isRunning}
            onClick={() =>
              void runAction(
                "simplification",
                currentInvention
                  ? `Analyse et explique simplement "${currentInvention.titre}" (${currentInvention.annee}) : contexte, impact et liens avec d'autres inventions du musée.`
                  : "Présente les grands thèmes du musée et aide-moi à choisir une salle ou un parcours guidé.",
                "synthese",
              )
            }
            className="flex flex-col items-start gap-1 rounded-xl border border-neutral-200 bg-white p-2.5 text-left transition hover:border-neutral-400 hover:bg-neutral-50 disabled:opacity-40"
          >
            <FileSearch className="h-3.5 w-3.5 text-neutral-800" aria-hidden="true" />
            <span className="text-[11px] font-semibold leading-tight text-neutral-900">
              Analyser
            </span>
            <span className="text-[10px] leading-tight text-neutral-500">
              Contexte &amp; sens
            </span>
          </button>

          <button
            type="button"
            disabled={isRunning}
            onClick={() =>
              void runAction(
                "verification",
                currentInvention
                  ? `Vérifie la cohérence de la fiche "${currentInvention.titre}" : faits, dates, distinction historique vs anticipation et points de vigilance.`
                  : "Rappelle les règles de cohérence du musée : distinction entre faits historiques (2006-2026) et anticipation (2027-2046).",
                "coherence",
              )
            }
            className="flex flex-col items-start gap-1 rounded-xl border border-neutral-200 bg-white p-2.5 text-left transition hover:border-neutral-400 hover:bg-neutral-50 disabled:opacity-40"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-neutral-800" aria-hidden="true" />
            <span className="text-[11px] font-semibold leading-tight text-neutral-900">
              Cohérence
            </span>
            <span className="text-[10px] leading-tight text-neutral-500">
              Réel vs fiction
            </span>
          </button>

          <button
            type="button"
            disabled={isRunning}
            onClick={() =>
              void runAction(
                "synthese",
                currentInvention
                  ? `Produis une synthèse structurée et directement exploitable sur "${currentInvention.titre}" (points clés, acteurs, impact, export).`
                  : "Produis une synthèse structurée des salles et parcours guidés du musée pour organiser ma visite.",
                "synthese",
              )
            }
            className="flex flex-col items-start gap-1 rounded-xl border border-neutral-200 bg-white p-2.5 text-left transition hover:border-neutral-400 hover:bg-neutral-50 disabled:opacity-40"
          >
            <FileText className="h-3.5 w-3.5 text-neutral-800" aria-hidden="true" />
            <span className="text-[11px] font-semibold leading-tight text-neutral-900">
              Exploiter
            </span>
            <span className="text-[10px] leading-tight text-neutral-500">
              Synthèse &amp; export
            </span>
          </button>
        </div>
      </header>

      {/* Zone centrale scrollable : résultats + navigation */}
      <main className="flex-1 overflow-y-auto p-3.5" aria-live="polite">
        <div className="space-y-3">
          {errorMsg && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-900"
            >
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          {(isRunning || result) && (
            <AgentPipelineBar traces={result?.traces ?? []} isRunning={isRunning} />
          )}

          {isRunning ? (
            <div className="flex flex-col items-center justify-center gap-2.5 py-12 text-center">
              <Loader2 className="h-6 w-6 animate-spin text-neutral-700" aria-hidden="true" />
              <p className="text-xs font-medium text-neutral-900">
                Les 4 agents analysent le musée…
              </p>
            </div>
          ) : !result ? (
            /* Accueil du compagnon : raccourcis de navigation dans le site */
            <div className="space-y-3">
              <div className="rounded-xl border border-neutral-200 bg-white p-3.5 text-xs leading-relaxed text-neutral-600">
                <p className="font-semibold text-neutral-900">
                  Besoin d&apos;aide pour explorer le musée ?
                </p>
                <p className="mt-1">
                  Sélectionnez une fiche ci-dessus pour l&apos;analyser, vérifier sa cohérence ou
                  exporter une synthèse — ou posez directement une question en bas.
                </p>
              </div>

              <div className="rounded-xl border border-neutral-200 bg-white p-3">
                <div className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
                  <Compass className="h-3 w-3" aria-hidden="true" />
                  Naviguer dans le musée
                </div>
                <div className="grid grid-cols-2 gap-1.5 text-xs">
                  {[
                    { label: "Salles thématiques", href: `${siteOrigin}/salles.html` },
                    { label: "Visites guidées", href: `${siteOrigin}/parcours.html` },
                    { label: "Expositions", href: `${siteOrigin}/expositions.html` },
                    { label: "Le futur (2027-2046)", href: `${siteOrigin}/futur.html` },
                  ].map((nav) => (
                    <a
                      key={nav.href}
                      href={nav.href}
                      target="_top"
                      className="flex items-center justify-between rounded-lg border border-neutral-200/80 bg-[#fbfbfa] px-2.5 py-2 font-medium text-neutral-800 transition hover:border-neutral-400 hover:bg-white"
                    >
                      <span className="truncate">{nav.label}</span>
                      <ExternalLink className="h-3 w-3 shrink-0 text-neutral-400" aria-hidden="true" />
                    </a>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Avertissement Anticipation obligatoire (Règle #2) */}
              {result.avertissementAnticipation && (
                <div
                  role="note"
                  className="flex items-start gap-2 rounded-xl border border-violet-200 bg-violet-50/70 p-2.5 text-[11px] leading-relaxed text-violet-950"
                >
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-violet-600" aria-hidden="true" />
                  <span>{result.avertissementAnticipation}</span>
                </div>
              )}

              {/* Réponse directe de l'assistant */}
              <div className="rounded-xl border border-neutral-200 bg-white p-3 text-xs leading-relaxed text-neutral-800">
                <div className="mb-1 flex items-center justify-between text-[10px] text-neutral-400">
                  <span className="font-semibold text-neutral-900">DocAgent</span>
                  <span className="font-mono">{(result.dureeTotaleMs / 1000).toFixed(1)}s</span>
                </div>
                <p>{result.reponseAssistant}</p>
              </div>

              {/* Onglets adaptés au widget */}
              <div
                role="tablist"
                aria-label="Vues compagnon DocAgent"
                className="grid grid-cols-3 gap-1 rounded-lg bg-neutral-200/60 p-1"
              >
                {(
                  [
                    { id: "synthese", label: "Synthèse & Export" },
                    { id: "coherence", label: `Cohérence (${result.anomalies.length})` },
                    { id: "echanges", label: "Navigation" },
                  ] as { id: WidgetTab; label: string }[]
                ).map((tab) => {
                  const selected = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => setActiveTab(tab.id)}
                      className={`rounded-md px-2 py-1 text-[11px] font-medium transition ${
                        selected
                          ? "bg-white text-neutral-950 shadow-2xs"
                          : "text-neutral-600 hover:text-neutral-900"
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* TAB 1 : SYNTHÈSE & EXPLOITATION */}
              {activeTab === "synthese" && (
                <div className="space-y-2.5 text-xs">
                  <div className="rounded-xl border border-neutral-200 bg-white p-3">
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="text-sm font-semibold text-neutral-900">
                        {result.synthese.titre}
                      </h2>
                      <span className="shrink-0 rounded-md border border-neutral-200 bg-neutral-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-neutral-800">
                        {result.synthese.scoreQualite}/100
                      </span>
                    </div>
                    <p className="mt-1.5 leading-relaxed text-neutral-600">
                      {result.synthese.resumeExecutif}
                    </p>

                    {result.synthese.pointsCles.length > 0 && (
                      <ul className="mt-2.5 space-y-1 border-t border-neutral-100 pt-2 text-neutral-700">
                        {result.synthese.pointsCles.map((pt, i) => (
                          <li key={i} className="flex items-start gap-1.5">
                            <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-neutral-400" />
                            <span>{pt}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  {/* Barre d'export 1 clic */}
                  <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-xl border border-neutral-200 bg-white p-2.5">
                    <span className="text-[11px] font-medium text-neutral-500">
                      Exporter la synthèse :
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={handleCopySynthesis}
                        className="inline-flex items-center gap-1 rounded-md border border-neutral-200 px-2 py-1 text-[11px] font-medium text-neutral-700 hover:bg-neutral-50"
                      >
                        {copied ? (
                          <Check className="h-3 w-3 text-emerald-600" aria-hidden="true" />
                        ) : (
                          <Copy className="h-3 w-3" aria-hidden="true" />
                        )}
                        {copied ? "Copié" : "Copier"}
                      </button>
                      <button
                        type="button"
                        onClick={() => exportMarkdown(buildContextDocument(), result)}
                        className="inline-flex items-center gap-1 rounded-md border border-neutral-200 px-2 py-1 text-[11px] font-medium text-neutral-700 hover:bg-neutral-50"
                      >
                        <Download className="h-3 w-3" aria-hidden="true" />
                        .md
                      </button>
                      <button
                        type="button"
                        onClick={() => exportJson(buildContextDocument(), result)}
                        className="inline-flex items-center gap-1 rounded-md border border-neutral-200 px-2 py-1 text-[11px] font-medium text-neutral-700 hover:bg-neutral-50"
                      >
                        <FileCode2 className="h-3 w-3" aria-hidden="true" />
                        .json
                      </button>
                      <button
                        type="button"
                        onClick={() => exportHtmlReport(buildContextDocument(), result)}
                        className="inline-flex items-center gap-1 rounded-md bg-neutral-900 px-2 py-1 text-[11px] font-medium text-white hover:bg-neutral-800"
                      >
                        <FileText className="h-3 w-3" aria-hidden="true" />
                        Rapport
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2 : COHÉRENCE */}
              {activeTab === "coherence" && (
                <div className="space-y-2 text-xs">
                  {result.anomalies.length === 0 ? (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 text-emerald-900">
                      Aucune incohérence détectée sur ce contenu.
                    </div>
                  ) : (
                    <ul className="space-y-2">
                      {result.anomalies.map((ano) => (
                        <li
                          key={ano.id}
                          className="rounded-xl border border-neutral-200 bg-white p-3"
                        >
                          <div className="mb-1 flex items-center gap-1.5">
                            <SeverityBadge gravite={ano.gravite} />
                            <span className="font-semibold text-neutral-900">{ano.titre}</span>
                          </div>
                          <p className="text-neutral-600">{ano.explication}</p>
                          <p className="mt-1.5 rounded-lg bg-neutral-50 px-2 py-1 text-[11px] text-neutral-800">
                            <strong>Conseil :</strong> {ano.suggestion}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {/* TAB 3 : NAVIGATION & ÉVÉNEMENTS LIÉS */}
              {activeTab === "echanges" && (
                <div className="space-y-2.5 text-xs">
                  {result.inventionsConsultees.length > 0 && (
                    <div className="rounded-xl border border-neutral-200 bg-white p-3">
                      <div className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
                        Aller voir ces fiches dans le musée
                      </div>
                      <ul className="space-y-1">
                        {result.inventionsConsultees.map((inv) => (
                          <li key={inv.id} className="flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => void loadInvention(inv.id)}
                              className="truncate text-left font-medium text-neutral-800 hover:underline"
                            >
                              {inv.annee} · {inv.titre}
                            </button>
                            <a
                              href={`${siteOrigin}/invention.html?id=${encodeURIComponent(inv.id)}`}
                              target="_top"
                              className="inline-flex shrink-0 items-center gap-1 rounded border border-neutral-200 px-1.5 py-0.5 text-[10px] text-neutral-600 hover:bg-neutral-50 hover:text-neutral-900"
                            >
                              Ouvrir
                              <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
                            </a>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {chatHistory.length > 0 && (
                    <div className="space-y-1.5">
                      {chatHistory.slice(-6).map((turn, idx) => (
                        <div
                          key={idx}
                          className={`rounded-xl px-3 py-2 text-xs ${
                            turn.role === "user"
                              ? "ml-6 bg-neutral-900 text-white"
                              : "mr-6 border border-neutral-200 bg-white text-neutral-700"
                          }`}
                        >
                          {turn.content}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      {/* Barre de question en langage naturel */}
      <footer className="shrink-0 border-t border-neutral-200/80 bg-white px-3.5 py-2.5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!question.trim()) return;
            void runAction("complet", question.trim(), "synthese");
          }}
          className="flex items-center gap-2 rounded-xl border border-neutral-200 bg-[#fbfbfa] px-2.5 py-1.5 focus-within:border-neutral-400 focus-within:bg-white"
        >
          <Sparkles className="h-3.5 w-3.5 shrink-0 text-neutral-400" aria-hidden="true" />
          <label htmlFor="widget-question" className="sr-only">
            Poser une question sur le musée ou cet événement
          </label>
          <input
            id="widget-question"
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            disabled={isRunning}
            placeholder="Poser une question sur l'événement ou le musée…"
            className="flex-1 bg-transparent text-xs text-neutral-900 placeholder:text-neutral-400 focus:outline-none"
          />
          <button
            type="submit"
            disabled={isRunning || !question.trim()}
            aria-label="Envoyer la question"
            className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-neutral-900 text-white hover:bg-neutral-800 disabled:opacity-30"
          >
            {isRunning ? (
              <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
            ) : (
              <ArrowUp className="h-3 w-3" aria-hidden="true" />
            )}
          </button>
        </form>
      </footer>
    </div>
  );
}
