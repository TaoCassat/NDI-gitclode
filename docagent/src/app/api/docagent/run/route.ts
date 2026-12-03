import { NextResponse } from "next/server";
import { z } from "zod";
import { runDocAgentPipeline } from "@/lib/agents";

// Durée max Vercel (les 4 agents Mistral prennent 8–20s)
export const maxDuration = 60;

// Rate-limit simple en mémoire par IP (protège le quota Mistral en ligne)
const WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 15;
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(req: Request): { ok: boolean; retryAfterSec?: number } {
  const forwarded = req.headers.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "local";
  const now = Date.now();
  const bucket = rateBuckets.get(ip);

  if (!bucket || now > bucket.resetAt) {
    rateBuckets.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return { ok: true };
  }

  if (bucket.count >= MAX_REQUESTS_PER_WINDOW) {
    return { ok: false, retryAfterSec: Math.ceil((bucket.resetAt - now) / 1000) };
  }

  bucket.count += 1;
  return { ok: true };
}

/**
 * Authentification optionnelle via DOCAGENT_API_TOKEN :
 * - Si non définie : libre (local / démo).
 * - Si définie : autorise les appels Bearer <token> (ex. MCP) ET les requêtes même origine (UI web).
 */
function checkAuth(req: Request): boolean {
  const expected = process.env.DOCAGENT_API_TOKEN?.trim();
  if (!expected) return true;

  const auth = req.headers.get("authorization");
  if (auth === `Bearer ${expected}`) return true;

  // Autorise l'interface web hébergée sur la même origine
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (origin && host) {
    try {
      if (new URL(origin).host === host) return true;
    } catch {
      // ignore invalid origin
    }
  }

  return false;
}

const runSchema = z.object({
  document: z
    .string()
    .trim()
    .min(10, "Le document doit contenir au moins 10 caractères.")
    .max(25_000, "Le document dépasse la limite de 25 000 caractères."),
  instruction: z.string().max(1500).optional(),
  mode: z
    .enum(["complet", "correction", "verification", "synthese", "simplification"])
    .optional(),
  inventionId: z
    .string()
    .regex(/^(inv|fut)-\d{4}(-\d{2})?$/, "Identifiant d'invention invalide.")
    .optional(),
  historique: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(2000),
        timestamp: z.string(),
      }),
    )
    .max(12)
    .optional(),
});

export async function POST(req: Request) {
  if (!checkAuth(req)) {
    return NextResponse.json(
      { erreur: "Non autorisé : jeton Bearer DOCAGENT_API_TOKEN requis." },
      { status: 401 },
    );
  }

  const limit = checkRateLimit(req);
  if (!limit.ok) {
    return NextResponse.json(
      {
        erreur: `Trop de requêtes. Réessayez dans ${limit.retryAfterSec ?? 30} secondes.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSec ?? 30) },
      },
    );
  }

  try {
    const body = await req.json().catch(() => null);
    const parsed = runSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          erreur: parsed.error.issues[0]?.message || "Paramètres invalides.",
          details: parsed.error.issues,
        },
        { status: 400 },
      );
    }

    const result = await runDocAgentPipeline(parsed.data);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    console.error("[DocAgent /api/docagent/run]", error);
    const message =
      error instanceof Error ? error.message : "Erreur interne lors de l'exécution de DocAgent.";
    return NextResponse.json({ erreur: message }, { status: 500 });
  }
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204 });
}
