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
      gap: 8px;
      padding: 12px 18px;
      border: 0;
      border-radius: 999px;
      background: #18181b;
      color: #ffffff;
      font: 600 13px/1 Inter, system-ui, -apple-system, sans-serif;
      cursor: pointer;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.18);
      border: 1px solid rgba(255, 255, 255, 0.12);
    }
    #docagent-fab:hover { background: #27272a; }
    #docagent-fab:focus-visible { outline: 2px solid #18181b; outline-offset: 3px; }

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
      border-radius: 16px;
      border: 1px solid #d4d4d8;
      background: #ffffff;
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.22);
    }
    #docagent-drawer[data-open="true"] { display: flex; }

    #docagent-drawer-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 10px 14px;
      background: #18181b;
      color: #ffffff;
      font: 600 13px/1.2 system-ui, -apple-system, sans-serif;
    }
    #docagent-drawer-actions {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    #docagent-drawer-actions a,
    #docagent-drawer-actions button {
      color: #ffffff;
      background: transparent;
      border: 1px solid rgba(255,255,255,0.28);
      border-radius: 8px;
      padding: 4px 10px;
      font: 500 12px/1.2 system-ui, -apple-system, sans-serif;
      text-decoration: none;
      cursor: pointer;
    }
    #docagent-drawer-actions a:hover,
    #docagent-drawer-actions button:hover {
      background: rgba(255,255,255,0.14);
    }
    #docagent-iframe {
      flex: 1;
      width: 100%;
      border: 0;
      background: #f8f7f4;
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
  const title = document.createElement("span");
  title.textContent = "DocAgent · Assistant éditorial IA";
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
  fab.textContent = "✦ DocAgent";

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
