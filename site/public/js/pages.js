// Rendu de chaque page. La page est choisie par <body data-page="...">.
import { api, badgeNature, carteInvention, credits, el, grille, imageInvention, message, ORIGINES, param, SALLES_ICONES, titrePage } from "./musee.js";

const contenu = () => document.getElementById("contenu");

const pages = {
  // Accueil : frise 2006-2026, une section par année (3 inventions chacune).
  async accueil() {
    const inventions = await api("/inventions?nature=historique");
    const parAnnee = Map.groupBy(inventions, (i) => i.annee);
    const annees = [...parAnnee.keys()].sort((a, b) => a - b);

    const index = el("ol", { class: "frise__index" }, annees.map((a) => el("li", {}, el("a", { href: `#annee-${a}` }, String(a)))));
    const sections = annees.map((a) =>
      el("section", { class: "annee", id: `annee-${a}`, "aria-labelledby": `titre-${a}` },
        el("h2", { class: "annee__titre", id: `titre-${a}` }, String(a)),
        grille(parAnnee.get(a)),
      ),
    );
    contenu().replaceChildren(
      el("div", { class: "frise" }, el("nav", { "aria-label": "Aller à une année" }, index), el("div", {}, sections)),
    );
  },

  // Liste des salles, ou une salle (?id=).
  async salles() {
    const id = param("id");
    const salles = await api("/salles");
    if (!id) {
      titrePage("Salles");
      contenu().replaceChildren(
        el("h1", {}, "Les salles"),
        el("ul", { class: "grille" }, salles.map((s) =>
          el("li", { class: "carte" },
            el("div", { class: "carte__sans-image", "aria-hidden": "true" }, SALLES_ICONES[s.icone] ?? "•"),
            el("h2", { class: "carte__titre" }, el("a", { href: `/salles.html?id=${s.id}` }, s.nom)),
            el("p", {}, s.description),
          ),
        )),
      );
      return;
    }
    const salle = salles.find((s) => s.id === id);
    if (!salle) return message("Cette salle n'existe pas.");
    const inventions = await api(`/inventions?nature=historique&salle_id=${encodeURIComponent(id)}`);
    titrePage(salle.nom);
    contenu().replaceChildren(
      el("p", { class: "surtitre" }, "Salle"),
      el("h1", {}, salle.nom),
      el("p", { class: "chapeau" }, salle.description),
      el("p", {}, `${inventions.length} inventions`),
      grille(inventions),
    );
  },

  // Fiche d'une invention (?id=).
  async invention() {
    const id = param("id");
    if (!id) return message("Aucune invention demandée.");
    const inv = await api(`/inventions/${encodeURIComponent(id)}`).catch((e) => (message(e.message), null));
    if (!inv) return;
    const [salles, tousCredits] = await Promise.all([api("/salles"), credits()]);
    const salle = salles.find((s) => s.id === inv.salle_id);
    const credit = tousCredits[inv.id]?.images?.[0];
    titrePage(inv.titre);

    const image = imageInvention(inv, { classe: "fiche__image" });
    image.alt = credit?.description ? `${inv.titre} : ${credit.description}` : inv.titre;

    const infos = el("dl", {},
      el("dt", {}, "Année"), el("dd", {}, String(inv.annee)),
      el("dt", {}, "Nature"), el("dd", {}, badgeNature(inv.nature)),
      salle && [el("dt", {}, "Salle"), el("dd", {}, el("a", { href: `/salles.html?id=${salle.id}` }, salle.nom))],
      inv.origine && [el("dt", {}, "Origine"), el("dd", {}, ORIGINES[inv.origine] ?? inv.origine)],
      inv.acteurs?.length > 0 && [el("dt", {}, "Acteurs"), el("dd", {}, inv.acteurs.join(", "))],
      inv.lieu && [el("dt", {}, "Lieu"), el("dd", {}, inv.lieu)],
    );

    contenu().replaceChildren(
      el("p", {}, el("a", { href: `/#annee-${inv.annee}` }, `← Retour à ${inv.annee}`)),
      el("article", { class: "fiche" },
        el("div", {},
          el("p", { class: "surtitre" }, String(inv.annee)),
          el("h1", {}, inv.titre),
          el("p", { class: "chapeau" }, inv.resume),
          el("p", {}, inv.description),
          inv.impact && el("p", {}, el("strong", {}, "Impact : "), inv.impact),
          inv.sources?.length > 0 && el("details", {}, el("summary", {}, "Sources"),
            el("ul", {}, inv.sources.map((s) => el("li", {}, el("a", { href: s, rel: "noopener" }, s))))),
        ),
        el("aside", {},
          el("figure", { style: "margin:0" }, el("div", { class: "fiche__media" }, image),
            credit && el("figcaption", { class: "credit" },
              `${credit.credit ?? ""} · ${credit.auteur ?? "auteur inconnu"} · `,
              credit.licence_url ? el("a", { href: credit.licence_url, rel: "noopener" }, credit.licence) : credit.licence ?? "",
            ),
          ),
          infos,
        ),
      ),
    );
  },

  // Visites guidées : liste, ou une visite (?id=) étape par étape.
  async parcours() {
    const id = param("id");
    const tous = await api("/parcours");
    if (!id) {
      titrePage("Visites guidées");
      contenu().replaceChildren(
        el("h1", {}, "Visites guidées"),
        el("ul", { class: "grille" }, tous.map((p) =>
          el("li", { class: "carte" },
            el("h2", { class: "carte__titre" }, el("a", { href: `/parcours.html?id=${p.id}` }, p.titre)),
            el("p", { class: "carte__meta" }, `${p.duree_min} min · ${p.inventions.length} étapes · public : ${p.public}`),
          ),
        )),
      );
      return;
    }
    const p = tous.find((x) => x.id === id);
    if (!p) return message("Cette visite n'existe pas.");
    titrePage(p.titre);
    contenu().replaceChildren(
      el("p", { class: "surtitre" }, `Visite guidée · ${p.duree_min} min`),
      el("h1", {}, p.titre),
      el("ol", { class: "etapes" }, p.inventions.map((inv) => el("li", {}, el("ul", { class: "grille" }, carteInvention(inv))))),
    );
  },

  // Expositions : liste, ou une exposition (?id=).
  async expositions() {
    const id = param("id");
    const toutes = await api("/expositions");
    const dates = (e) => (e.type === "permanente" ? "Exposition permanente" : `Exposition éphémère · du ${e.debut} au ${e.fin}`);
    if (!id) {
      titrePage("Expositions");
      contenu().replaceChildren(
        el("h1", {}, "Expositions"),
        el("ul", { class: "grille" }, toutes.map((e) =>
          el("li", { class: "carte" },
            el("p", { class: "carte__meta" }, dates(e)),
            el("h2", { class: "carte__titre" }, el("a", { href: `/expositions.html?id=${e.id}` }, e.titre)),
            el("p", {}, `${e.inventions.length} inventions`),
          ),
        )),
      );
      return;
    }
    const expo = toutes.find((e) => e.id === id);
    if (!expo) return message("Cette exposition n'existe pas.");
    const inventions = await Promise.all(expo.inventions.map((i) => api(`/inventions/${i}`)));
    titrePage(expo.titre);
    contenu().replaceChildren(el("p", { class: "surtitre" }, dates(expo)), el("h1", {}, expo.titre), grille(inventions));
  },
};

const nom = document.body.dataset.page;
pages[nom]?.().catch((e) => {
  console.error(e);
  message(`Impossible de charger la page : ${e.message}`);
});
