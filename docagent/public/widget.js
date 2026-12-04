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
      display: grid;
      place-items: center;
      width: 54px;
      height: 54px;
      min-height: 44px;
      padding: 0;
      border: 0;
      border-radius: 999px;
      background: transparent;
      color: #faf8f4;
      cursor: pointer;
      filter: drop-shadow(0 8px 20px rgba(27, 27, 27, 0.22));
      transition: transform 0.28s cubic-bezier(0.23, 1, 0.32, 1), filter 0.28s ease;
    }
    #docagent-fab:hover {
      transform: translateY(-2px) scale(1.04);
      filter: drop-shadow(0 12px 26px rgba(27, 27, 27, 0.28));
    }
    #docagent-fab:focus-visible {
      outline: 3px solid #0b57d0;
      outline-offset: 4px;
    }
    #docagent-fab svg {
      display: block;
      width: 54px;
      height: 54px;
    }
    #docagent-fab .docagent-eyes {
      transition: transform 0.3s cubic-bezier(0.23, 1, 0.32, 1), opacity 0.2s ease;
    }
    #docagent-fab .docagent-eye {
      transform-box: fill-box;
      transform-origin: center;
    }
    #docagent-fab:hover .docagent-eyes {
      transform: translate(1.2px, -1px);
    }
    #docagent-fab:hover .docagent-eye {
      animation: docagent-blink 1.6s ease-in-out 1;
    }
    @keyframes docagent-blink {
      0%, 100% { transform: scaleY(1); }
      45% { transform: scaleY(1); }
      52% { transform: scaleY(0.12); }
      60% { transform: scaleY(1); }
    }
    #docagent-fab .docagent-close-icon {
      opacity: 0;
      transform: scale(0.75);
      transform-box: fill-box;
      transform-origin: center;
      transition: opacity 0.2s ease, transform 0.25s cubic-bezier(0.23, 1, 0.32, 1);
    }
    #docagent-fab[aria-expanded="true"] .docagent-eyes {
      opacity: 0;
    }
    #docagent-fab[aria-expanded="true"] .docagent-close-icon {
      opacity: 1;
      transform: scale(1);
    }
    #docagent-fab::after {
      content: "DocAgent";
      position: absolute;
      right: calc(100% + 10px);
      top: 50%;
      transform: translateY(-50%) translateX(4px);
      padding: 5px 10px;
      border-radius: 2px;
      border: 1px solid #1b1b1b;
      background: #faf8f4;
      color: #1b1b1b;
      font: italic 400 15px/1.1 "Instrument Serif", Georgia, "Times New Roman", serif;
      white-space: nowrap;
      pointer-events: none;
      opacity: 0;
      box-shadow: 0 6px 16px rgba(27, 27, 27, 0.12);
      transition: opacity 0.2s ease, transform 0.2s cubic-bezier(0.23, 1, 0.32, 1);
    }
    #docagent-fab:hover::after,
    #docagent-fab:focus-visible::after {
      opacity: 1;
      transform: translateY(-50%) translateX(0);
    }
    #docagent-fab[aria-expanded="true"]::after {
      opacity: 0;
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
      #docagent-fab::after,
      #docagent-fab .docagent-eyes,
      #docagent-fab .docagent-close-icon,
      #docagent-drawer-actions a,
      #docagent-drawer-actions button {
        transition: none;
        animation: none;
      }
      #docagent-fab:hover {
        transform: none;
      }
      #docagent-fab:hover .docagent-eyes {
        transform: none;
      }
      #docagent-fab:hover .docagent-eye {
        animation: none;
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
  title.style.alignItems = "center";
  const titleIcon = document.createElement("span");
  titleIcon.setAttribute("aria-hidden", "true");
  titleIcon.style.display = "inline-flex";
  titleIcon.innerHTML = `<svg width="20" height="20" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M24 3C36.8 3 45 10.8 45 24.4C45 37.8 36.2 45 23.6 45C11 45 3 37.4 3 24C3 10.6 11.2 3 24 3Z" fill="#1b1b1b"/><rect x="17.5" y="21.5" width="4.6" height="10" rx="2.3" fill="#faf8f4"/><rect x="27.2" y="21.5" width="4.6" height="10" rx="2.3" fill="#faf8f4"/></svg>`;
  const titleBrand = document.createElement("strong");
  titleBrand.textContent = "DocAgent";
  const titleSub = document.createElement("span");
  titleSub.textContent = "· Guide éditorial";
  title.append(titleIcon, titleBrand, titleSub);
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
  fab.setAttribute("aria-label", "Ouvrir DocAgent, l'assistant du musée");
  fab.innerHTML = `<svg width="54" height="54" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M24 3C36.8 3 45 10.8 45 24.4C45 37.8 36.2 45 23.6 45C11 45 3 37.4 3 24C3 10.6 11.2 3 24 3Z" fill="#1b1b1b" stroke="#faf8f4" stroke-width="1.5"/>
    <g class="docagent-eyes">
      <rect class="docagent-eye" x="17.5" y="21.5" width="4.6" height="10" rx="2.3" fill="#faf8f4"/>
      <rect class="docagent-eye" x="27.2" y="21.5" width="4.6" height="10" rx="2.3" fill="#faf8f4"/>
    </g>
    <g class="docagent-close-icon" stroke="#faf8f4" stroke-width="2.6" stroke-linecap="round">
      <line x1="17.5" y1="17.5" x2="30.5" y2="30.5"/>
      <line x1="30.5" y1="17.5" x2="17.5" y2="30.5"/>
    </g>
  </svg>`;

  let loaded = false;
  function setOpen(next) {
    drawer.dataset.open = next ? "true" : "false";
    fab.setAttribute("aria-expanded", next ? "true" : "false");
    fab.setAttribute(
      "aria-label",
      next ? "Fermer DocAgent" : "Ouvrir DocAgent, l'assistant du musée",
    );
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
