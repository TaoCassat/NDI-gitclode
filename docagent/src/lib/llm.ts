const MISTRAL_ENDPOINT = "https://api.mistral.ai/v1/chat/completions";

export interface LlmMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface LlmJsonOptions {
  messages: LlmMessage[];
  temperature?: number;
  maxTokens?: number;
  model?: string;
}

export function getLlmModel(): string {
  return process.env.MISTRAL_MODEL?.trim() || "mistral-medium-latest";
}

function getMistralApiKey(): string {
  const key = process.env.MISTRAL_API_KEY?.trim();
  if (!key) {
    throw new Error(
      "Clé MISTRAL_API_KEY absente. Ajoutez-la dans docagent/.env.local avant de lancer DocAgent.",
    );
  }
  return key;
}

/**
 * Extrait un objet JSON valide d'une réponse LLM (même si entouré de ```json).
 */
function parseJsonSafe<T>(raw: string): T {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start !== -1 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1)) as T;
    }
    throw new Error("Le modèle Mistral n'a pas renvoyé un JSON exploitable.");
  }
}

export async function callLlmJson<T>(options: LlmJsonOptions): Promise<{ data: T; dureeMs: number }> {
  const start = Date.now();
  const apiKey = getMistralApiKey();
  const model = options.model ?? getLlmModel();

  const res = await fetch(MISTRAL_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: options.messages,
      temperature: options.temperature ?? 0.2,
      max_tokens: options.maxTokens ?? 3000,
      response_format: { type: "json_object" },
    }),
    signal: AbortSignal.timeout(45_000),
  });

  if (!res.ok) {
    const errorText = await res.text().catch(() => "");
    throw new Error(`Erreur Mistral HTTP ${res.status}: ${errorText.slice(0, 300)}`);
  }

  const json = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const content = json.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error("Réponse vide renvoyée par Mistral.");
  }

  const data = parseJsonSafe<T>(content);
  return { data, dureeMs: Date.now() - start };
}
