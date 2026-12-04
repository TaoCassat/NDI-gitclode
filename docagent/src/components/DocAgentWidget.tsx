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
import { DocAgentMascot } from "./DocAgentMascot";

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
      <span className="inline-flex items-center gap-1 rounded-[2px] border border-[#b3261e]/30 bg-[#fdf2f1] px-1.5 py-0.5 text-[10px] font-medium text-[#b3261e]">
        <AlertCircle className="h-3 w-3" aria-hidden="true" />
        Critique
      </span>
    );
  }
  if (gravite === "moyenne") {
    return (
      <span className="inline-flex items-center gap-1 rounded-[2px] border border-amber-700/25 bg-[#fff8e6] px-1.5 py-0.5 text-[10px] font-medium text-amber-900">
        <AlertTriangle className="h-3 w-3" aria-hidden="true" />
        Attention
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-[2px] border border-[#d8d4cc] bg-[#f3f1ed] px-1.5 py-0.5 text-[10px] font-medium text-[#555555]">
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
    <div className="flex h-screen flex-col bg-[#faf8f4] text-[#1b1b1b]">
      {/* Bandeau contexte éditorial (1 seule ligne, sélecteur unifié) */}
      <div className="flex shrink-0 items-center gap-2 border-b border-[#d8d4cc] bg-[#fffcf8] px-4 py-2.5">
        {coverImage && (
          // eslint-disable-next-line @next/next/img-element
          <img
            src={coverImage.url}
            alt={coverImage.description || currentInvention?.titre || "Illustration"}
            className="h-7 w-7 shrink-0 rounded-[2px] border border-[#d8d4cc] object-cover"
          />
        )}
        {currentInvention && (
          <span
            className={`h-2 w-2 shrink-0 rounded-full ${
              currentInvention.nature === "anticipation"
                ? "bg-[#5b2a86]"
                : "bg-[#1f5f3f]"
            }`}
            title={
              currentInvention.nature === "anticipation"
                ? "Anticipation (fiction)"
                : "Historique (fait réel)"
            }
          />
        )}

        <div className="relative min-w-0 flex-1">
          <label htmlFor="widget-invention-select" className="sr-only">
            Choisir un événement du musée
          </label>
          <select
            id="widget-invention-select"
            value={selectedId}
            disabled={loadingDoc || !catalogue?.connecte}
            onChange={(e) => void loadInvention(e.target.value)}
            className="w-full cursor-pointer appearance-none truncate rounded-[2px] border border-transparent bg-transparent py-1 pl-1.5 pr-6 text-xs font-medium text-[#1b1b1b] transition hover:border-[#d8d4cc] hover:bg-white focus:border-[#1b1b1b] focus:bg-white"
          >
            <option value="">Musée des réussites (2006–2046)</option>
            {(catalogue?.inventions ?? []).map((inv) => (
              <option key={inv.id} value={inv.id}>
                {inv.annee} · {inv.titre}
              </option>
            ))}
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-1.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#555555]"
            aria-hidden="true"
          />
        </div>
      </div>

      {/* Corps principal */}
      <main className="flex flex-1 flex-col overflow-y-auto" aria-live="polite">
        {errorMsg && (
          <div
            role="alert"
            className="mx-4 mt-3 flex items-center gap-2 rounded-[2px] border-l-2 border-[#b3261e] bg-white px-3 py-2 text-xs text-[#8c1d18]"
          >
            <AlertCircle className="h-4 w-4 shrink-0 text-[#b3261e]" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

        {isRunning ? (
          <div className="my-auto flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
            <Loader2 className="h-5 w-5 animate-spin text-[#1b1b1b]" aria-hidden="true" />
            <p className="font-serif text-lg italic text-[#1b1b1b]">
              Analyse multi-agents en cours…
            </p>
            <p className="text-[11px] uppercase tracking-[0.12em] text-[#555555]">
              Vérification · Rédaction · Synthèse
            </p>
          </div>
        ) : !result ? (
          /* État d'accueil éditorial galerie sans trous vides */
          <div className="flex flex-1 flex-col justify-between gap-4 px-5 py-5">
            <div className="space-y-4">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <DocAgentMascot size={22} className="shrink-0" />
                  <p className="font-serif text-[12px] uppercase tracking-[0.14em] text-[#555555]">
                    Compagnon du musée
                  </p>
                </div>
                <h1 className="font-serif text-[26px] font-normal leading-[1.08] tracking-[-0.01em] text-[#1b1b1b]">
                  {currentInvention ? (
                    <>
                      Explorer <em className="italic">« {currentInvention.titre} »</em>
                    </>
                  ) : (
                    <>
                      Comment vous guider <em className="italic">dans le musée</em> ?
                    </>
                  )}
              </h1>
              <p className="text-xs leading-relaxed text-[#555555]">
                {currentInvention
                  ? "Obtenez du contexte supplémentaire, vérifiez la cohérence ou exportez une synthèse."
                  : "Choisissez une action rapide ou posez votre question ci-dessous."}
              </p>
            </div>

            {/* 3 actions numérotées style galerie : fiche précise vs navigation générale du musée */}
            <div className="space-y-2">
              {(currentInvention
                ? [
                    {
                      num: "01",
                      icon: <FileSearch className="h-3.5 w-3.5" aria-hidden="true" />,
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
                      num: "02",
                      icon: <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />,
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
                      num: "03",
                      icon: <FileText className="h-3.5 w-3.5" aria-hidden="true" />,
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
                      num: "01",
                      icon: <Compass className="h-3.5 w-3.5" aria-hidden="true" />,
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
                      num: "02",
                      icon: <MapIcon className="h-3.5 w-3.5" aria-hidden="true" />,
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
                      num: "03",
                      icon: <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />,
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
                  className="group flex w-full items-center justify-between gap-3 rounded-[2px] border border-[#d8d4cc] bg-white px-3.5 py-3 text-left transition hover:border-[#1b1b1b] hover:bg-[#fffcf8]"
                >
                  <div className="flex items-center gap-3">
                    <span className="font-serif text-base italic text-[#555555] transition group-hover:text-[#1b1b1b]">
                      {item.num}
                    </span>
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[2px] border border-[#d8d4cc] bg-[#faf8f4] text-[#1b1b1b] transition group-hover:border-[#1b1b1b] group-hover:bg-[#1b1b1b] group-hover:text-[#faf8f4]">
                      {item.icon}
                    </span>
                    <div>
                      <div className="text-[13px] font-medium text-[#1b1b1b]">
                        {item.title}
                      </div>
                      <div className="text-[11px] text-[#555555]">{item.desc}</div>
                    </div>
                  </div>
                  <ChevronRight
                    className="h-4 w-4 shrink-0 text-[#8c877e] transition group-hover:translate-x-0.5 group-hover:text-[#1b1b1b]"
                    aria-hidden="true"
                  />
                </button>
              ))}
              </div>
            </div>

            {/* Liens de navigation discrets sur une ligne */}
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 border-t border-[#d8d4cc] pt-4 text-[11px] text-[#555555]">
              <span className="font-serif uppercase tracking-[0.12em]">Aller vers :</span>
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
                    className="text-[#1b1b1b] underline decoration-[#d8d4cc] underline-offset-3 transition hover:text-[#b3261e] hover:decoration-[#b3261e]"
                  >
                    {nav.label}
                  </a>
                </span>
              ))}
            </div>
          </div>
        ) : (
          /* Vue résultat éditoriale */
          <div className="space-y-4 px-4 py-4">
            <div className="flex items-center justify-between text-[11px] text-[#555555]">
              <button
                type="button"
                onClick={() => setResult(null)}
                className="inline-flex items-center gap-1 font-medium text-[#1b1b1b] transition hover:text-[#b3261e]"
              >
                <ArrowLeft className="h-3 w-3" aria-hidden="true" />
                Accueil
              </button>
              <span className="font-mono text-[10px]">
                4 agents · {(result.dureeTotaleMs / 1000).toFixed(1)}s
              </span>
            </div>

            {result.avertissementAnticipation && (
              <div
                role="note"
                className="flex items-start gap-2 rounded-[2px] border-l-2 border-[#5b2a86] bg-[#e7aaff]/35 px-3 py-2.5 text-[11px] leading-relaxed text-[#1b1b1b]"
              >
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#5b2a86]" aria-hidden="true" />
                <span>{result.avertissementAnticipation}</span>
              </div>
            )}

            <div className="rounded-[2px] border border-[#d8d4cc] bg-white p-3.5">
              <div className="mb-1.5 flex items-center gap-1.5 font-serif text-sm italic text-[#555555]">
                <DocAgentMascot size={17} className="shrink-0" />
                DocAgent
              </div>
              <p className="text-[13px] leading-relaxed text-[#1b1b1b]">
                {result.reponseAssistant}
              </p>
            </div>

            {/* Onglets éditoriaux soulignés */}
            <div
              role="tablist"
              aria-label="Détails de l'analyse"
              className="flex gap-5 border-b border-[#d8d4cc]"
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
                        ? "border-[#1b1b1b] text-[#1b1b1b]"
                        : "border-transparent text-[#555555] hover:text-[#1b1b1b]"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {activeTab === "synthese" && (
              <div className="space-y-3 text-xs">
                <div className="space-y-2 rounded-[2px] border border-[#d8d4cc] bg-white p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="font-serif text-lg font-normal leading-tight text-[#1b1b1b]">
                      {result.synthese.titre}
                    </h2>
                    <span className="shrink-0 rounded-[2px] border border-[#1b1b1b] bg-[#faf8f4] px-2 py-0.5 font-serif text-sm italic text-[#1b1b1b]">
                      {result.synthese.scoreQualite}/100
                    </span>
                  </div>
                  <p className="leading-relaxed text-[#555555]">
                    {result.synthese.resumeExecutif}
                  </p>

                  {result.synthese.pointsCles.length > 0 && (
                    <ul className="space-y-1.5 border-t border-[#d8d4cc]/70 pt-2.5 text-[#1b1b1b]">
                      {result.synthese.pointsCles.map((pt, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[#1b1b1b]" />
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Export discret en ligne */}
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={handleCopySynthesis}
                    className="inline-flex items-center gap-1 rounded-[2px] border border-[#d8d4cc] bg-white px-2.5 py-1 text-[11px] font-medium text-[#1b1b1b] transition hover:border-[#1b1b1b] hover:bg-[#f3f1ed]"
                  >
                    {copied ? (
                      <Check className="h-3 w-3 text-[#1f5f3f]" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3 w-3" aria-hidden="true" />
                    )}
                    {copied ? "Copié" : "Copier"}
                  </button>
                  <button
                    type="button"
                    onClick={() => exportMarkdown(buildContextDocument(), result)}
                    className="inline-flex items-center gap-1 rounded-[2px] border border-[#d8d4cc] bg-white px-2.5 py-1 text-[11px] font-medium text-[#1b1b1b] transition hover:border-[#1b1b1b] hover:bg-[#f3f1ed]"
                  >
                    <Download className="h-3 w-3" aria-hidden="true" />
                    .md
                  </button>
                  <button
                    type="button"
                    onClick={() => exportJson(buildContextDocument(), result)}
                    className="inline-flex items-center gap-1 rounded-[2px] border border-[#d8d4cc] bg-white px-2.5 py-1 text-[11px] font-medium text-[#1b1b1b] transition hover:border-[#1b1b1b] hover:bg-[#f3f1ed]"
                  >
                    <FileCode2 className="h-3 w-3" aria-hidden="true" />
                    .json
                  </button>
                  <button
                    type="button"
                    onClick={() => exportHtmlReport(buildContextDocument(), result)}
                    className="inline-flex items-center gap-1 rounded-[2px] border border-[#1b1b1b] bg-[#1b1b1b] px-2.5 py-1 text-[11px] font-medium text-[#faf8f4] transition hover:bg-white hover:text-[#1b1b1b]"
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
                  <p className="rounded-[2px] border-l-2 border-[#1f5f3f] bg-white px-3.5 py-2.5 text-[#1f5f3f]">
                    Aucune incohérence détectée sur ce contenu.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {result.anomalies.map((ano) => (
                      <li
                        key={ano.id}
                        className="space-y-1.5 rounded-[2px] border border-[#d8d4cc] bg-white p-3"
                      >
                        <div className="flex items-center gap-1.5">
                          <SeverityBadge gravite={ano.gravite} />
                          <span className="font-semibold text-[#1b1b1b]">{ano.titre}</span>
                        </div>
                        <p className="leading-relaxed text-[#555555]">{ano.explication}</p>
                        <p className="border-t border-[#d8d4cc]/60 pt-1.5 text-[11px] text-[#555555]">
                          <span className="font-semibold text-[#1b1b1b]">Conseil :</span>{" "}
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
                  <div className="space-y-1.5 rounded-[2px] border border-[#d8d4cc] bg-white p-3">
                    <div className="font-serif text-[11px] uppercase tracking-[0.14em] text-[#555555]">
                      Fiches liées dans le musée
                    </div>
                    <ul className="divide-y divide-[#d8d4cc]/70">
                      {result.inventionsConsultees.map((inv) => (
                        <li
                          key={inv.id}
                          className="flex items-center justify-between gap-2 py-2 first:pt-1 last:pb-0"
                        >
                          <button
                            type="button"
                            onClick={() => void loadInvention(inv.id)}
                            className="truncate text-left font-medium text-[#1b1b1b] hover:text-[#b3261e] hover:underline"
                          >
                            <span className="font-serif italic">{inv.annee}</span> · {inv.titre}
                          </button>
                          <a
                            href={`${siteOrigin}/invention.html?id=${encodeURIComponent(inv.id)}`}
                            target="_top"
                            className="inline-flex shrink-0 items-center gap-1 text-[11px] text-[#555555] transition hover:text-[#1b1b1b]"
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
                  <p className="border-t border-[#d8d4cc] pt-2 text-[11px] text-[#555555]">
                    Illustration : {coverImage.auteur} (
                    {coverImage.licenceUrl ? (
                      <a
                        href={coverImage.licenceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline hover:text-[#1b1b1b]"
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
                  <div className="space-y-1.5 border-t border-[#d8d4cc] pt-2.5">
                    {chatHistory.slice(-4).map((turn, idx) => (
                      <div
                        key={idx}
                        className={`rounded-[2px] px-3 py-2 text-xs ${
                          turn.role === "user"
                            ? "ml-8 bg-[#1b1b1b] text-[#faf8f4]"
                            : "mr-6 border border-[#d8d4cc] bg-white text-[#1b1b1b]"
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

      {/* Barre de question éditoriale */}
      <footer className="shrink-0 border-t border-[#d8d4cc] bg-[#fffcf8] px-4 py-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!question.trim()) return;
            void runAction("complet", question.trim(), "synthese");
          }}
          className="flex items-center gap-2 rounded-[2px] border border-[#d8d4cc] bg-white px-3 py-2 transition focus-within:border-[#1b1b1b]"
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
            placeholder="Poser une question sur le musée…"
            className="flex-1 bg-transparent text-xs text-[#1b1b1b] placeholder:text-[#8c877e] focus:outline-none"
          />
          <button
            type="submit"
            disabled={isRunning || !question.trim()}
            aria-label="Envoyer la question"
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
