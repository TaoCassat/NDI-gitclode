/**
 * Widget flottant DocAgent pour le Musée des réussites de l'Humanité.
 * Intégration sur n'importe quelle page du site (1 ligne) :
 *   <script src="http://localhost:3001/widget.js" defer></script>
 *
 * Détecte automatiquement `?id=inv-...` ou `?id=fut-...` sur invention.html
 * pour pré-charger la fiche dans DocAgent.
 */
(() => {
  if (document.getElementById("docagent-widget-root")) return;

  const currentScript = document.currentScript;
  const origin =
    currentScript && currentScript.src
      ? new URL(currentScript.src).origin
      : "http://localhost:3001";

  const style = document.createElement("style");
  style.textContent = `
    #docagent-fab {
      position: fixed;
      right: calc(var(--reserve-menu, 0px) + 20px);
      bottom: 20px;
      z-index: 9998;
      display: inline-flex;
      align-items: center;
      gap: 9px;
      min-height: 44px;
      padding: 10px 18px;
      border-radius: 2px;
      border: 1px solid #1b1b1b;
      background: #1b1b1b;
      color: #faf8f4;
      font: 500 13px/1 "Bricolage Grotesque", system-ui, -apple-system, "Segoe UI", sans-serif;
      letter-spacing: 0.02em;
      cursor: pointer;
      box-shadow: 0 10px 28px rgba(27, 27, 27, 0.16);
      transition: background-color 0.25s cubic-bezier(0.23, 1, 0.32, 1), color 0.25s cubic-bezier(0.23, 1, 0.32, 1), transform 0.25s cubic-bezier(0.23, 1, 0.32, 1);
    }
    #docagent-fab .docagent-fab-mark {
      font: italic 400 17px/1 "Instrument Serif", Georgia, "Times New Roman", serif;
      letter-spacing: 0;
    }
    #docagent-fab:hover {
      background: #faf8f4;
      color: #1b1b1b;
    }
    #docagent-fab:focus-visible {
      outline: 3px solid #0b57d0;
      outline-offset: 3px;
    }

    #docagent-drawer {
      position: fixed;
      right: calc(var(--reserve-menu, 0px) + 20px);
      bottom: 76px;
      z-index: 9999;
      width: min(440px, calc(100vw - var(--reserve-menu, 0px) - 32px));
      height: min(560px, calc(100vh - 110px));
      display: none;
      flex-direction: column;
      overflow: hidden;
      border-radius: 2px;
      border: 1px solid #1b1b1b;
      background: #faf8f4;
      box-shadow: 0 24px 60px rgba(27, 27, 27, 0.18);
    }
    #docagent-drawer[data-open="true"] { display: flex; }

    #docagent-drawer-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 11px 16px;
      background: #faf8f4;
      color: #1b1b1b;
      border-bottom: 1px solid #d8d4cc;
      font: 400 13px/1.2 "Bricolage Grotesque", system-ui, -apple-system, "Segoe UI", sans-serif;
    }
    #docagent-drawer-title {
      display: inline-flex;
      align-items: baseline;
      gap: 8px;
      min-width: 0;
    }
    #docagent-drawer-title strong {
      font: italic 400 19px/1 "Instrument Serif", Georgia, "Times New Roman", serif;
      color: #1b1b1b;
      letter-spacing: -0.01em;
    }
    #docagent-drawer-title span {
      font-size: 11px;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      color: #555555;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    #docagent-drawer-actions {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-shrink: 0;
    }
    #docagent-drawer-actions a,
    #docagent-drawer-actions button {
      color: #1b1b1b;
      background: #ffffff;
      border: 1px solid rgba(27, 27, 27, 0.28);
      border-radius: 2px;
      padding: 5px 10px;
      font: 500 12px/1.2 "Bricolage Grotesque", system-ui, -apple-system, "Segoe UI", sans-serif;
      text-decoration: none;
      cursor: pointer;
      transition: background-color 0.2s ease, color 0.2s ease, border-color 0.2s ease;
    }
    #docagent-drawer-actions a:hover,
    #docagent-drawer-actions button:hover {
      background: #1b1b1b;
      color: #faf8f4;
      border-color: #1b1b1b;
    }
    #docagent-drawer-actions a:focus-visible,
    #docagent-drawer-actions button:focus-visible {
      outline: 2px solid #0b57d0;
      outline-offset: 2px;
    }
    #docagent-iframe {
      flex: 1;
      width: 100%;
      border: 0;
      background: #faf8f4;
    }
    @media (prefers-reduced-motion: reduce) {
      #docagent-fab,
      #docagent-drawer-actions a,
      #docagent-drawer-actions button {
        transition: none;
      }
    }
  `;
  document.head.appendChild(style);

  const root = document.createElement("div");
  root.id = "docagent-widget-root";

  const params = new URLSearchParams(window.location.search);
  const invId = params.get("id");
  const isInventionId = invId && /^(inv|fut)-\d{4}(-\d{2})?$/.test(invId);
  const siteParam = `&site=${encodeURIComponent(window.location.origin)}`;
  const embedUrl = `${origin}/?embed=1${siteParam}${isInventionId ? `&invention=${encodeURIComponent(invId)}` : ""}`;
  const fullUrl = `${origin}/${isInventionId ? `?invention=${encodeURIComponent(invId)}` : ""}`;

  const drawer = document.createElement("aside");
  drawer.id = "docagent-drawer";
  drawer.setAttribute("aria-label", "Panneau DocAgent");
  drawer.dataset.open = "false";

  const bar = document.createElement("div");
  bar.id = "docagent-drawer-bar";
  const title = document.createElement("div");
  title.id = "docagent-drawer-title";
  const titleBrand = document.createElement("strong");
  titleBrand.textContent = "DocAgent";
  const titleSub = document.createElement("span");
  titleSub.textContent = "· Guide éditorial";
  title.append(titleBrand, titleSub);
  const actions = document.createElement("div");
  actions.id = "docagent-drawer-actions";

  const openFull = document.createElement("a");
  openFull.href = fullUrl;
  openFull.target = "_blank";
  openFull.rel = "noopener noreferrer";
  openFull.textContent = "Atelier complet ↗";

  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.textContent = "Fermer";
  closeBtn.setAttribute("aria-label", "Fermer le panneau DocAgent");

  actions.append(openFull, closeBtn);
  bar.append(title, actions);

  const iframe = document.createElement("iframe");
  iframe.id = "docagent-iframe";
  iframe.setAttribute("aria-label", "DocAgent · Assistant du Musée");

  drawer.append(bar, iframe);

  const fab = document.createElement("button");
  fab.id = "docagent-fab";
  fab.type = "button";
  fab.setAttribute("aria-expanded", "false");
  fab.setAttribute("aria-controls", "docagent-drawer");
  const fabMark = document.createElement("span");
  fabMark.className = "docagent-fab-mark";
  fabMark.setAttribute("aria-hidden", "true");
  fabMark.textContent = "DocAgent";
  const fabLabel = document.createElement("span");
  fabLabel.textContent = "· Guide";
  fab.append(fabMark, fabLabel);

  let loaded = false;
  function setOpen(next) {
    drawer.dataset.open = next ? "true" : "false";
    fab.setAttribute("aria-expanded", next ? "true" : "false");
    if (next && !loaded) {
      iframe.src = embedUrl;
      loaded = true;
    }
    if (!next) fab.focus();
  }

  fab.addEventListener("click", () => setOpen(drawer.dataset.open !== "true"));
  closeBtn.addEventListener("click", () => setOpen(false));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && drawer.dataset.open === "true") setOpen(false);
  });

  root.append(drawer, fab);
  document.body.appendChild(root);
})();
