import type { DocAgentRunResult } from "./types";

function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function slugify(text: string): string {
  return (
    text
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "document-musee"
  );
}

export function exportMarkdown(documentText: string, result: DocAgentRunResult | null) {
  const titre = result?.synthese.titre || "document-musee";
  const header = result
    ? [
        `<!-- Export DocAgent · Musée des réussites de l'Humanité -->`,
        `<!-- Nature : ${result.natureDetectee} -->`,
        result.avertissementAnticipation ? `> **Avertissement** : ${result.avertissementAnticipation}\n` : "",
      ]
        .filter(Boolean)
        .join("\n")
    : "";

  const syntheseBlock = result
    ? [
        "\n\n---",
        `## Synthèse structurée (${result.synthese.titre})`,
        result.synthese.resumeExecutif,
        "",
        "### Points clés",
        ...result.synthese.pointsCles.map((p) => `- ${p}`),
      ].join("\n")
    : "";

  const full = `${header}${header ? "\n" : ""}${documentText}${syntheseBlock}\n`;
  triggerDownload(`${slugify(titre)}.md`, full, "text/markdown;charset=utf-8");
}

export function exportJson(documentText: string, result: DocAgentRunResult | null) {
  const titre = result?.synthese.titre || "document-musee";
  const payload = {
    source: "DocAgent · Musée des réussites de l'Humanité (NDI 2026)",
    exporteLe: new Date().toISOString(),
    nature: result?.natureDetectee ?? "indeterminee",
    avertissementAnticipation: result?.avertissementAnticipation ?? null,
    document: documentText,
    synthese: result?.synthese ?? null,
    anomalies: result?.anomalies ?? [],
    inventionsConsultees: result?.inventionsConsultees ?? [],
  };
  triggerDownload(
    `${slugify(titre)}.json`,
    JSON.stringify(payload, null, 2),
    "application/json;charset=utf-8",
  );
}

function escapeHtml(str: string): string {
  return str
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function exportHtmlReport(documentText: string, result: DocAgentRunResult | null) {
  const titre = result?.synthese.titre || "Rapport DocAgent · Musée";
  const nature = result?.natureDetectee ?? "indeterminee";

  const html = `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(titre)}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; max-width: 820px; margin: 2rem auto; padding: 0 1.25rem; color: #18181b; line-height: 1.6; }
    .badge { display: inline-block; padding: 0.2rem 0.65rem; border-radius: 999px; font-size: 0.85rem; font-weight: 600; background: #e0e7ff; color: #1e3a8a; }
    .warn { background: #fef3c7; border-left: 4px solid #d97706; padding: 0.75rem 1rem; margin: 1rem 0; }
    pre { white-space: pre-wrap; background: #f4f4f5; padding: 1rem; border-radius: 8px; font-family: inherit; }
    h1, h2 { color: #0f172a; }
    ul { padding-left: 1.25rem; }
  </style>
</head>
<body>
  <p><span class="badge">Nature : ${escapeHtml(nature)}</span></p>
  <h1>${escapeHtml(titre)}</h1>
  ${
    result?.avertissementAnticipation
      ? `<div class="warn"><strong>Anticipation (fiction) :</strong> ${escapeHtml(result.avertissementAnticipation)}</div>`
      : ""
  }
  ${
    result?.synthese
      ? `<section>
          <h2>Synthèse exécutive</h2>
          <p>${escapeHtml(result.synthese.resumeExecutif)}</p>
          <h3>Points clés</h3>
          <ul>${result.synthese.pointsCles.map((p) => `<li>${escapeHtml(p)}</li>`).join("")}</ul>
        </section>`
      : ""
  }
  <section>
    <h2>Document final</h2>
    <pre>${escapeHtml(documentText)}</pre>
  </section>
  <footer style="margin-top:2rem;font-size:0.85rem;color:#52525b;">
    Généré par DocAgent · Musée des réussites de l'Humanité (Nuit de l'Info 2026)
  </footer>
</body>
</html>`;

  triggerDownload(`${slugify(titre)}.html`, html, "text/html;charset=utf-8");
}
