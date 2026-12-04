"use client";

import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronRight,
  Compass,
  Copy,
  Download,
  ExternalLink,
  FileCode2,
  FileSearch,
  FileText,
  Info,
  Loader2,
  Map as MapIcon,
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

type WidgetTab = "synthese" | "coherence" | "plus";

function SeverityBadge({ gravite }: { gravite: DocumentIssue["gravite"] }) {
  if (gravite === "critique") {
    return (
      <span className="inline-flex items-center gap-1 rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-medium text-rose-700">
        <AlertCircle className="h-3 w-3" aria-hidden="true" />
        Critique
      </span>
    );
  }
  if (gravite === "moyenne") {
    return (
      <span className="inline-flex items-center gap-1 rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
        <AlertTriangle className="h-3 w-3" aria-hidden="true" />
        Attention
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded bg-neutral-100 px-1.5 py-0.5 text-[10px] font-medium text-neutral-600">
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

  return (
    <div className="flex h-screen flex-col bg-white text-[#191919]">
      {/* Bandeau contexte minimaliste (1 seule ligne) */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-neutral-100 px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          {coverImage && (
            // eslint-disable-next-line @next/next/img-element
            <img
              src={coverImage.url}
              alt={coverImage.description || currentInvention?.titre || "Illustration"}
              className="h-7 w-7 shrink-0 rounded-md object-cover ring-1 ring-neutral-200/80"
            />
          )}
          <div className="flex min-w-0 items-center gap-2">
            {currentInvention && (
              <span
                className={`h-2 w-2 shrink-0 rounded-full ${
                  currentInvention.nature === "anticipation"
                    ? "bg-violet-500"
                    : "bg-emerald-500"
                }`}
                title={
                  currentInvention.nature === "anticipation"
                    ? "Anticipation (fiction)"
                    : "Historique (fait réel)"
                }
              />
            )}
            <span className="truncate text-xs font-medium text-neutral-900">
              {currentInvention
                ? `${currentInvention.annee} · ${currentInvention.titre}`
                : "Musée des réussites (2006–2046)"}
            </span>
          </div>
        </div>

        {/* Sélecteur discret façon ghost button */}
        <div className="relative shrink-0">
          <label htmlFor="widget-invention-select" className="sr-only">
            Choisir un événement du musée
          </label>
          <select
            id="widget-invention-select"
            value={selectedId}
            disabled={loadingDoc || !catalogue?.connecte}
            onChange={(e) => void loadInvention(e.target.value)}
            className="cursor-pointer appearance-none rounded-md py-1 pl-2 pr-6 text-xs font-medium text-neutral-500 transition hover:bg-neutral-100 hover:text-neutral-900 focus:bg-neutral-100"
          >
            <option value="">Tout le musée</option>
            {(catalogue?.inventions ?? []).map((inv) => (
              <option key={inv.id} value={inv.id}>
                {inv.annee} · {inv.titre}
              </option>
            ))}
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-1.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400"
            aria-hidden="true"
          />
        </div>
      </div>

      {/* Corps principal */}
      <main className="flex flex-1 flex-col overflow-y-auto" aria-live="polite">
        {errorMsg && (
          <div
            role="alert"
            className="mx-4 mt-3 flex items-center gap-2 rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-800"
          >
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

        {isRunning ? (
          <div className="my-auto flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
            <Loader2 className="h-5 w-5 animate-spin text-neutral-400" aria-hidden="true" />
            <p className="text-xs font-medium text-neutral-600">
              Analyse multi-agents en cours…
            </p>
          </div>
        ) : !result ? (
          /* État d'accueil aéré façon Notion AI / ChatGPT */
          <div className="my-auto space-y-6 px-5 py-6">
            <div className="space-y-1.5">
              <div className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-neutral-100 text-neutral-700">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              </div>
              <h1 className="text-base font-semibold tracking-tight text-neutral-900">
                {currentInvention
                  ? `Explorer « ${currentInvention.titre} »`
                  : "Comment vous guider dans le musée ?"}
              </h1>
              <p className="text-xs leading-relaxed text-neutral-500">
                {currentInvention
                  ? "Obtenez du contexte supplémentaire, vérifiez la cohérence ou exportez une synthèse."
                  : "Choisissez une action rapide ou posez votre question ci-dessous."}
              </p>
            </div>

            {/* 3 lignes d'action adaptées : fiche précise vs navigation générale du musée */}
            <div className="space-y-1">
              {(currentInvention
                ? [
                    {
                      icon: <FileSearch className="h-4 w-4" aria-hidden="true" />,
                      title: "Analyser & expliquer",
                      desc: "Contexte, impact et liens avec le musée",
                      action: () =>
                        void runAction(
                          "simplification",
                          `Analyse et explique simplement "${currentInvention.titre}" (${currentInvention.annee}) : contexte, impact et liens avec d'autres inventions du musée.`,
                          "synthese",
                        ),
                    },
                    {
                      icon: <ShieldCheck className="h-4 w-4" aria-hidden="true" />,
                      title: "Vérifier la cohérence",
                      desc: "Faits, dates et distinction réel / fiction",
                      action: () =>
                        void runAction(
                          "verification",
                          `Vérifie la cohérence de la fiche "${currentInvention.titre}" : faits, dates, distinction historique vs anticipation et points de vigilance.`,
                          "coherence",
                        ),
                    },
                    {
                      icon: <FileText className="h-4 w-4" aria-hidden="true" />,
                      title: "Synthèse & export",
                      desc: "Points clés structurés (.md, .json, .html)",
                      action: () =>
                        void runAction(
                          "synthese",
                          `Produis une synthèse structurée et directement exploitable sur "${currentInvention.titre}" (points clés, acteurs, impact, export).`,
                          "synthese",
                        ),
                    },
                  ]
                : [
                    {
                      icon: <Compass className="h-4 w-4" aria-hidden="true" />,
                      title: "Découvrir des inventions marquantes",
                      desc: "Explorer les 6 salles (IA, espace, santé, planète, Lépine)",
                      action: () =>
                        void runAction(
                          "complet",
                          "Présente 5 inventions marquantes réparties dans les 6 salles du musée (avec leur année et salle) pour me donner envie de commencer ma visite.",
                          "synthese",
                        ),
                    },
                    {
                      icon: <MapIcon className="h-4 w-4" aria-hidden="true" />,
                      title: "Choisir une visite guidée",
                      desc: "Comparer les parcours selon votre temps et vos envies",
                      action: () =>
                        void runAction(
                          "synthese",
                          "Compare les visites guidées (parcours) disponibles au musée selon leur durée et leur public, et recommande-moi par laquelle commencer.",
                          "synthese",
                        ),
                    },
                    {
                      icon: <ShieldCheck className="h-4 w-4" aria-hidden="true" />,
                      title: "Réel (2006–2026) vs Futur (2027–2046)",
                      desc: "Comprendre la séparation historique / anticipation",
                      action: () =>
                        void runAction(
                          "verification",
                          "Explique clairement comment le musée sépare les inventions historiques réelles (2006-2026) des scénarios d'anticipation fictionnels (2027-2046) et comment fonctionne la page Le futur.",
                          "synthese",
                        ),
                    },
                  ]
              ).map((item) => (
                <button
                  key={item.title}
                  type="button"
                  onClick={item.action}
                  className="group flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-neutral-50"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-neutral-100 text-neutral-700 transition group-hover:bg-white group-hover:shadow-2xs">
                      {item.icon}
                    </span>
                    <div>
                      <div className="text-[13px] font-medium text-neutral-900">
                        {item.title}
                      </div>
                      <div className="text-[11px] text-neutral-500">{item.desc}</div>
                    </div>
                  </div>
                  <ChevronRight
                    className="h-4 w-4 shrink-0 text-neutral-300 transition group-hover:translate-x-0.5 group-hover:text-neutral-500"
                    aria-hidden="true"
                  />
                </button>
              ))}
            </div>

            {/* Liens de navigation discrets sur une ligne */}
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 border-t border-neutral-100 pt-4 text-[11px] text-neutral-400">
              <span>Aller vers :</span>
              {[
                { label: "Salles", href: `${siteOrigin}/salles.html` },
                { label: "Visites guidées", href: `${siteOrigin}/parcours.html` },
                { label: "Expositions", href: `${siteOrigin}/expositions.html` },
                { label: "Le futur (2027–2046)", href: `${siteOrigin}/futur.html` },
              ].map((nav, idx) => (
                <span key={nav.href} className="inline-flex items-center gap-2.5">
                  {idx > 0 && <span aria-hidden="true">·</span>}
                  <a
                    href={nav.href}
                    target="_top"
                    className="text-neutral-600 transition hover:text-neutral-950 hover:underline underline-offset-2"
                  >
                    {nav.label}
                  </a>
                </span>
              ))}
            </div>
          </div>
        ) : (
          /* Vue résultat épurée */
          <div className="space-y-4 px-4 py-4">
            <div className="flex items-center justify-between text-[11px] text-neutral-400">
              <button
                type="button"
                onClick={() => setResult(null)}
                className="inline-flex items-center gap-1 font-medium text-neutral-600 hover:text-neutral-950"
              >
                <ArrowLeft className="h-3 w-3" aria-hidden="true" />
                Accueil
              </button>
              <span className="font-mono">
                4 agents · {(result.dureeTotaleMs / 1000).toFixed(1)}s
              </span>
            </div>

            {result.avertissementAnticipation && (
              <div
                role="note"
                className="flex items-start gap-2 rounded-xl bg-violet-50/80 px-3 py-2.5 text-[11px] leading-relaxed text-violet-950"
              >
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-violet-600" aria-hidden="true" />
                <span>{result.avertissementAnticipation}</span>
              </div>
            )}

            <p className="text-[13.5px] leading-relaxed text-neutral-800">
              {result.reponseAssistant}
            </p>

            {/* Onglets minimalistes soulignés */}
            <div
              role="tablist"
              aria-label="Détails de l'analyse"
              className="flex gap-4 border-b border-neutral-100"
            >
              {(
                [
                  { id: "synthese", label: "Synthèse" },
                  { id: "coherence", label: `Cohérence (${result.anomalies.length})` },
                  { id: "plus", label: "Aller plus loin" },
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
                    className={`border-b-2 pb-2 text-xs font-medium transition ${
                      selected
                        ? "border-neutral-900 text-neutral-950"
                        : "border-transparent text-neutral-400 hover:text-neutral-700"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {activeTab === "synthese" && (
              <div className="space-y-3 text-xs">
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="text-sm font-semibold text-neutral-900">
                      {result.synthese.titre}
                    </h2>
                    <span className="shrink-0 rounded-md bg-neutral-100 px-1.5 py-0.5 font-mono text-[11px] font-medium text-neutral-700">
                      {result.synthese.scoreQualite}/100
                    </span>
                  </div>
                  <p className="leading-relaxed text-neutral-600">
                    {result.synthese.resumeExecutif}
                  </p>

                  {result.synthese.pointsCles.length > 0 && (
                    <ul className="space-y-1.5 pt-1 text-neutral-700">
                      {result.synthese.pointsCles.map((pt, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-neutral-400" />
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Export discret en ligne */}
                <div className="flex flex-wrap items-center gap-1.5 border-t border-neutral-100 pt-3">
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
                    className="inline-flex items-center gap-1 rounded-md bg-neutral-900 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-neutral-800"
                  >
                    <FileText className="h-3 w-3" aria-hidden="true" />
                    Rapport
                  </button>
                </div>
              </div>
            )}

            {activeTab === "coherence" && (
              <div className="space-y-2.5 text-xs">
                {result.anomalies.length === 0 ? (
                  <p className="rounded-xl bg-emerald-50/70 px-3 py-2.5 text-emerald-900">
                    Aucune incohérence détectée sur ce contenu.
                  </p>
                ) : (
                  <ul className="divide-y divide-neutral-100">
                    {result.anomalies.map((ano) => (
                      <li key={ano.id} className="space-y-1 py-2.5 first:pt-0">
                        <div className="flex items-center gap-1.5">
                          <SeverityBadge gravite={ano.gravite} />
                          <span className="font-medium text-neutral-900">{ano.titre}</span>
                        </div>
                        <p className="text-neutral-600">{ano.explication}</p>
                        <p className="text-[11px] text-neutral-500">
                          <span className="font-medium text-neutral-700">Conseil :</span>{" "}
                          {ano.suggestion}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {activeTab === "plus" && (
              <div className="space-y-3 text-xs">
                {result.inventionsConsultees.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-medium text-neutral-400">
                      Fiches liées dans le musée
                    </div>
                    <ul className="divide-y divide-neutral-100">
                      {result.inventionsConsultees.map((inv) => (
                        <li
                          key={inv.id}
                          className="flex items-center justify-between gap-2 py-1.5"
                        >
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
                            className="inline-flex shrink-0 items-center gap-1 text-[11px] text-neutral-500 hover:text-neutral-900"
                          >
                            Ouvrir
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {coverImage && (
                  <p className="border-t border-neutral-100 pt-2 text-[11px] text-neutral-400">
                    Illustration : {coverImage.auteur} (
                    {coverImage.licenceUrl ? (
                      <a
                        href={coverImage.licenceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline hover:text-neutral-700"
                      >
                        {coverImage.licence}
                      </a>
                    ) : (
                      coverImage.licence
                    )}
                    )
                  </p>
                )}

                {chatHistory.length > 0 && (
                  <div className="space-y-1.5 border-t border-neutral-100 pt-2">
                    {chatHistory.slice(-4).map((turn, idx) => (
                      <div
                        key={idx}
                        className={`rounded-xl px-3 py-2 text-xs ${
                          turn.role === "user"
                            ? "ml-8 bg-neutral-900 text-white"
                            : "mr-6 bg-neutral-50 text-neutral-700"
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
      </main>

      {/* Barre de question flottante */}
      <footer className="shrink-0 px-4 pb-3.5 pt-2">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!question.trim()) return;
            void runAction("complet", question.trim(), "synthese");
          }}
          className="flex items-center gap-2 rounded-2xl border border-neutral-200 bg-white px-3 py-2 shadow-[0_2px_12px_rgba(0,0,0,0.04)] focus-within:border-neutral-400"
        >
          <label htmlFor="widget-question" className="sr-only">
            Poser une question sur le musée ou cet événement
          </label>
          <input
            id="widget-question"
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            disabled={isRunning}
            placeholder="Poser une question…"
            className="flex-1 bg-transparent text-xs text-neutral-900 placeholder:text-neutral-400 focus:outline-none"
          />
          <button
            type="submit"
            disabled={isRunning || !question.trim()}
            aria-label="Envoyer la question"
            className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-neutral-900 text-white transition hover:bg-neutral-800 disabled:opacity-25"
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
