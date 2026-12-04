import { NextResponse } from "next/server";
import { z } from "zod";
import { repondreQuestionVisiteur } from "@/lib/guide";
import { checkRateLimit } from "@/lib/rate-limit";

export const maxDuration = 60;

/**
 * POST /api/docagent/question — réponse de guide aux questions des visiteurs (bulle du site).
 * Corps : { question, inventionId?, historique? } → { reponse, inventions[], avertissementAnticipation }.
 */
const schema = z.object({
  question: z.string().trim().min(2, "Question trop courte.").max(600, "Question trop longue."),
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
  const limit = checkRateLimit(req);
  if (!limit.ok) {
    return NextResponse.json(
      { erreur: `Trop de requêtes. Réessayez dans ${limit.retryAfterSec ?? 30} secondes.` },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSec ?? 30) } },
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { erreur: parsed.error.issues[0]?.message || "Paramètres invalides." },
      { status: 400 },
    );
  }

  try {
    return NextResponse.json(await repondreQuestionVisiteur(parsed.data));
  } catch (error) {
    console.error("[DocAgent /api/docagent/question]", error);
    return NextResponse.json(
      { erreur: "Le guide est momentanément indisponible. Réessayez dans un instant." },
      { status: 500 },
    );
  }
}
