import { NextResponse } from "next/server";
import { z } from "zod";
import { runDocAgentPipeline } from "@/lib/agents";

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
