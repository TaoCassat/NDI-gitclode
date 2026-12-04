"use client";

import { ArrowUp, ExternalLink, Loader2, RotateCcw } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ChatTurn, Nature } from "@/lib/types";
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

interface MuseeCatalogue {
  apiUrl: string;
  connecte: boolean;
  inventions: CatalogueItem[];
  parcours: ParcoursItem[];
}

interface InventionLien {
  id: string;
  titre: string;
  annee: number;
  nature: Nature;
  url: string;
}

interface GuideAnswer {
  reponse: string;
  inventions: InventionLien[];
  avertissementAnticipation: string | null;
}

interface WidgetMessage {
  role: "user" | "assistant";
  content: string;
  anticipationNote?: string | null;
  inventions?: InventionLien[];
}

export function DocAgentWidget() {
  const searchParams = useSearchParams();
  const initialInventionId =
    searchParams.get("invention") || searchParams.get("id") || undefined;

  const [catalogue, setCatalogue] = useState<MuseeCatalogue | null>(null);
  const [selectedId, setSelectedId] = useState<string>(initialInventionId ?? "");
  const [question, setQuestion] = useState<string>("");
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [messages, setMessages] = useState<WidgetMessage[]>([]);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Charger le catalogue du musée pour le contexte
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

  // Précharger la fiche courante si ?invention=... ou ?id=...
  const loadInvention = useCallback(async (id: string) => {
    if (!id) return;
    try {
      const res = await fetch(`/api/musee?type=invention&id=${encodeURIComponent(id)}`);
      if (res.ok) setSelectedId(id);
    } catch {
      // Silencieux : le widget reste utilisable avec le contexte général du musée
    }
  }, []);

  useEffect(() => {
    if (initialInventionId) {
      void loadInvention(initialInventionId);
    }
  }, [initialInventionId, loadInvention]);

  // Défilement automatique vers le dernier message
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isRunning]);

  const currentInvention = useMemo(
    () => catalogue?.inventions.find((i) => i.id === selectedId) ?? null,
    [catalogue, selectedId],
  );

  const suggestions = useMemo(() => {
    if (currentInvention) {
      return [
        `Explique simplement « ${currentInvention.titre} »`,
        "Quel impact sur notre quotidien aujourd'hui ?",
        "Quels liens avec d'autres inventions du musée ?",
        "Fait historique réel ou anticipation fictionnelle ?",
      ];
    }
    return [
      "Quelles sont les inventions marquantes de 2006 à 2026 ?",
      "Quelle visite guidée choisir selon mon temps ?",
      "Comment le musée sépare le réel du futur (2027–2046) ?",
      "Recommande-moi une salle pour commencer ma visite",
    ];
  }, [currentInvention]);

  const sendQuestion = async (rawPrompt: string) => {
    const prompt = rawPrompt.trim();
    if (!prompt || isRunning) return;

    setErrorMsg(null);
    setQuestion("");
    setMessages((prev) => [...prev, { role: "user", content: prompt }]);
    setIsRunning(true);

    const historique: ChatTurn[] = messages.slice(-6).map((m) => ({
      role: m.role,
      content: m.content,
      timestamp: "",
    }));

    try {
      // Mode guide : une vraie réponse à la question, appuyée sur tout le catalogue du musée
      // (le pipeline d'édition /api/docagent/run reste réservé à l'Atelier).
      const res = await fetch("/api/docagent/question", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: prompt,
          inventionId: selectedId || undefined,
          historique,
        }),
      });

      const data = (await res.json()) as GuideAnswer & { erreur?: string };
      if (!res.ok) {
        throw new Error(data.erreur || "Impossible d'obtenir une réponse.");
      }

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: data.reponse?.trim() || "Je n'ai pas pu formuler de réponse pour cette question.",
          anticipationNote: data.avertissementAnticipation ?? null,
          inventions: data.inventions ?? [],
        },
      ]);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : "Une erreur est survenue.");
    } finally {
      setIsRunning(false);
    }
  };

  const handleReset = () => {
    setMessages([]);
    setErrorMsg(null);
    setQuestion("");
    inputRef.current?.focus();
  };

  const studioHref = selectedId ? `/?invention=${encodeURIComponent(selectedId)}` : "/";

  return (
    <div className="flex h-screen flex-col bg-white text-[#1b1b1b]">
      {/* En-tête ultra-minimal */}
      <header className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-[#eceae4] px-4">
        <div className="flex min-w-0 items-center gap-2">
          <DocAgentMascot size={20} className="shrink-0" />
          <span className="font-serif text-[17px] italic leading-none text-[#1b1b1b]">
            DocAgent
          </span>
          {currentInvention && (
            <span className="truncate text-[11px] text-[#6b6862]">
              · {currentInvention.titre}
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-3">
          {messages.length > 0 && (
            <button
              type="button"
              onClick={handleReset}
              disabled={isRunning}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#6b6862] transition hover:text-[#1b1b1b] disabled:opacity-40"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              Réinitialiser
            </button>
          )}
          <a
            href={studioHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#6b6862] transition hover:text-[#1b1b1b]"
          >
            Atelier
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </a>
        </div>
      </header>

      {/* Corps principal : accueil centré ou fil de conversation */}
      <main className="flex flex-1 flex-col overflow-y-auto px-4" aria-live="polite">
        {messages.length === 0 && !isRunning ? (
          <div className="my-auto flex flex-col items-center py-6 text-center">
            <DocAgentMascot
              size={52}
              mood="idle"
              animated
              showShadow
              lookDown={question.length > 0}
              className="mb-2"
            />
            <h1 className="max-w-xs font-serif text-[26px] font-normal leading-[1.12] text-[#1b1b1b]">
              {currentInvention ? (
                <>
                  Parlons de <em className="italic">« {currentInvention.titre} »</em>
                </>
              ) : (
                <>
                  Comment puis-je <em className="italic">vous guider</em> ?
                </>
              )}
            </h1>

            <div className="mt-5 w-full max-w-sm space-y-2">
              {suggestions.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => void sendQuestion(suggestion)}
                  className="w-full rounded-xl border border-[#e4e2dc] bg-white px-3.5 py-2.5 text-left text-[13px] leading-snug text-[#1b1b1b] transition hover:border-[#1b1b1b]/30 hover:bg-[#f7f6f3]"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="mx-auto w-full max-w-md space-y-4 py-4">
            {messages.map((msg, idx) =>
              msg.role === "user" ? (
                <div key={idx} className="flex justify-end">
                  <div className="max-w-[85%] rounded-2xl bg-[#f3f1ed] px-3.5 py-2.5 text-[13px] leading-relaxed text-[#1b1b1b]">
                    {msg.content}
                  </div>
                </div>
              ) : (
                <div key={idx} className="flex items-start gap-2.5">
                  <DocAgentMascot size={24} mood="happy" animated className="mt-0.5 shrink-0" />
                  <div className="min-w-0 flex-1 space-y-2">
                    <p className="whitespace-pre-line text-[13.5px] leading-[1.6] text-[#1b1b1b]">
                      {msg.content}
                    </p>
                    {msg.inventions && msg.inventions.length > 0 && (
                      <ul className="flex flex-wrap gap-1.5" aria-label="Fiches citées">
                        {msg.inventions.map((inv) => (
                          <li key={inv.id}>
                            <a
                              href={inv.url}
                              target="_top"
                              className="inline-flex items-center gap-1 rounded-full border border-[#e4e2dc] px-2.5 py-1 text-[11.5px] text-[#1b1b1b] transition hover:border-[#1b1b1b]/40 hover:bg-[#f7f6f3]"
                            >
                              <span className="font-serif italic text-[#6b6862]">{inv.annee}</span>
                              {inv.titre}
                              {inv.nature === "anticipation" && (
                                <span className="text-[10px] text-[#5b2a86]">· fiction</span>
                              )}
                            </a>
                          </li>
                        ))}
                      </ul>
                    )}
                    {msg.anticipationNote && (
                      <p className="border-l-2 border-[#5b2a86] pl-2.5 text-[11px] leading-relaxed text-[#555555]">
                        {msg.anticipationNote}
                      </p>
                    )}
                  </div>
                </div>
              ),
            )}

            {isRunning && (
              <div className="flex items-center gap-2.5">
                <DocAgentMascot size={24} mood="thinking" animated className="shrink-0" />
                <span className="inline-flex items-center gap-1.5 text-xs text-[#6b6862]">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  Réflexion…
                </span>
              </div>
            )}

            {errorMsg && (
              <p
                role="alert"
                className="rounded-xl border border-[#b3261e]/25 bg-[#fdf2f1] px-3 py-2 text-xs text-[#8c1d18]"
              >
                {errorMsg}
              </p>
            )}

            <div ref={bottomRef} />
          </div>
        )}
      </main>

      {/* Barre de saisie unique façon ChatGPT */}
      <footer className="shrink-0 bg-white px-4 pb-3.5 pt-2">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendQuestion(question);
          }}
          className="mx-auto flex max-w-md items-center gap-2 rounded-2xl border border-[#e4e2dc] bg-white px-3.5 py-2 shadow-[0_2px_10px_rgba(27,27,27,0.04)] transition focus-within:border-[#1b1b1b]"
        >
          <label htmlFor="widget-question" className="sr-only">
            Poser une question sur le musée
          </label>
          <input
            ref={inputRef}
            id="widget-question"
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            disabled={isRunning}
            placeholder={
              currentInvention
                ? `Poser une question sur ${currentInvention.titre}…`
                : "Poser une question sur le musée…"
            }
            className="flex-1 bg-transparent text-[13px] text-[#1b1b1b] placeholder:text-[#8c877e] focus:outline-none"
          />
          <button
            type="submit"
            disabled={isRunning || !question.trim()}
            aria-label="Envoyer la question"
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#1b1b1b] text-white transition hover:bg-[#333333] disabled:opacity-25"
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
