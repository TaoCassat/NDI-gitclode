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
      width: 58px;
      height: 58px;
      min-height: 44px;
      padding: 0;
      border: 0;
      border-radius: 999px;
      background: transparent;
      color: #faf8f4;
      cursor: pointer;
      transition: transform 0.25s cubic-bezier(0.23, 1, 0.32, 1);
    }
    #docagent-fab:focus-visible {
      outline: 3px solid #0b57d0;
      outline-offset: 4px;
    }
    #docagent-fab svg {
      display: block;
      width: 58px;
      height: 58px;
      overflow: visible;
    }
    #docagent-fab .docagent-body {
      animation: docagent-float 3.6s ease-in-out infinite;
      transform-box: fill-box;
      transform-origin: center;
    }
    #docagent-fab:hover .docagent-body {
      animation: docagent-squish 0.45s cubic-bezier(0.23, 1, 0.32, 1) 1 forwards;
    }
    #docagent-fab[aria-expanded="true"] .docagent-body {
      animation: none;
    }
    #docagent-fab .docagent-shadow {
      transform-box: fill-box;
      transform-origin: center;
      animation: docagent-shadow-pulse 3.6s ease-in-out infinite;
    }
    #docagent-fab[aria-expanded="true"] .docagent-shadow {
      animation: none;
      opacity: 0.16;
    }
    #docagent-fab .docagent-eyes {
      transition: opacity 0.2s ease, transform 0.3s cubic-bezier(0.23, 1, 0.32, 1);
      animation: docagent-gaze 6.5s ease-in-out infinite;
    }
    #docagent-fab .docagent-eye {
      transform-box: fill-box;
      transform-origin: center;
      animation: docagent-blink 4.2s ease-in-out infinite;
    }
    #docagent-fab .docagent-sparkle {
      transform-box: fill-box;
      transform-origin: center;
      animation: docagent-sparkle-twinkle 2.8s ease-in-out infinite;
      transition: opacity 0.2s ease;
    }
    #docagent-fab[aria-expanded="true"] .docagent-sparkle {
      opacity: 0;
      animation: none;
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
      animation: none;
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
      border-radius: 6px;
      border: 1px solid rgba(27, 27, 27, 0.18);
      background: #ffffff;
      color: #1b1b1b;
      font: italic 400 15px/1.1 "Instrument Serif", Georgia, "Times New Roman", serif;
      white-space: nowrap;
      pointer-events: none;
      opacity: 0;
      box-shadow: 0 8px 20px rgba(27, 27, 27, 0.12);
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

    @keyframes docagent-float {
      0%, 100% { transform: translateY(0); }
      50% { transform: translateY(-3px); }
    }
    @keyframes docagent-shadow-pulse {
      0%, 100% { transform: scaleX(1); opacity: 0.18; }
      50% { transform: scaleX(0.82); opacity: 0.1; }
    }
    @keyframes docagent-squish {
      0% { transform: scale(1, 1) translateY(0); }
      35% { transform: scale(1.08, 0.93) translateY(1px); }
      70% { transform: scale(0.97, 1.05) translateY(-3px); }
      100% { transform: scale(1.04, 1.04) translateY(-2px); }
    }
    @keyframes docagent-blink {
      0%, 44%, 50%, 100% { transform: scaleY(1); }
      47% { transform: scaleY(0.1); }
    }
    @keyframes docagent-gaze {
      0%, 100% { transform: translate(0, 0); }
      30% { transform: translate(1.2px, -0.5px); }
      65% { transform: translate(-1px, 0.4px); }
    }
    @keyframes docagent-sparkle-twinkle {
      0%, 100% { transform: scale(0.85) rotate(0deg); opacity: 0.65; }
      50% { transform: scale(1.15) rotate(12deg); opacity: 1; }
    }

    #docagent-drawer {
      position: fixed;
      right: calc(var(--reserve-menu, 0px) + 20px);
      bottom: 84px;
      z-index: 9999;
      width: min(440px, calc(100vw - var(--reserve-menu, 0px) - 32px));
      height: min(560px, calc(100vh - 110px));
      display: none;
      flex-direction: column;
      overflow: hidden;
      border-radius: 20px;
      border: 1px solid rgba(27, 27, 27, 0.14);
      background: #ffffff;
      box-shadow: 0 22px 54px rgba(0, 0, 0, 0.14);
    }
    #docagent-drawer[data-open="true"] {
      display: flex;
    }

    #docagent-iframe {
      flex: 1;
      width: 100%;
      height: 100%;
      border: 0;
      background: #ffffff;
    }

    @media (prefers-reduced-motion: reduce) {
      #docagent-fab,
      #docagent-fab::after,
      #docagent-fab .docagent-body,
      #docagent-fab .docagent-shadow,
      #docagent-fab .docagent-eyes,
      #docagent-fab .docagent-eye,
      #docagent-fab .docagent-sparkle,
      #docagent-fab .docagent-close-icon {
        transition: none !important;
        animation: none !important;
      }
      #docagent-fab:hover .docagent-body {
        animation: none !important;
        transform: none !important;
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

  const drawer = document.createElement("aside");
  drawer.id = "docagent-drawer";
  drawer.setAttribute("aria-label", "Panneau DocAgent");
  drawer.dataset.open = "false";

  const iframe = document.createElement("iframe");
  iframe.id = "docagent-iframe";
  iframe.setAttribute("aria-label", "DocAgent · Assistant du Musée");

  drawer.append(iframe);

  const fab = document.createElement("button");
  fab.id = "docagent-fab";
  fab.type = "button";
  fab.setAttribute("aria-expanded", "false");
  fab.setAttribute("aria-controls", "docagent-drawer");
  fab.setAttribute("aria-label", "Ouvrir DocAgent, l'assistant du musée");
  fab.innerHTML = `<svg width="58" height="58" viewBox="0 -6 56 62" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <ellipse class="docagent-shadow" cx="24" cy="51" rx="14" ry="3.2" fill="#1b1b1b"/>
    <g class="docagent-body">
      <path d="M24 3C36.8 3 45 10.8 45 24.4C45 37.8 36.2 45 23.6 45C11 45 3 37.4 3 24C3 10.6 11.2 3 24 3Z" fill="#1b1b1b" stroke="#faf8f4" stroke-width="1.5"/>
      <path class="docagent-sparkle" d="M47 -1L48.4 2.6L52 4L48.4 5.4L47 9L45.6 5.4L42 4L45.6 2.6L47 -1Z" fill="#1b1b1b" stroke="#faf8f4" stroke-width="1"/>
      <g class="docagent-eyes">
        <rect class="docagent-eye" x="17.5" y="21.5" width="4.6" height="10" rx="2.3" fill="#faf8f4"/>
        <rect class="docagent-eye" x="27.2" y="21.5" width="4.6" height="10" rx="2.3" fill="#faf8f4"/>
      </g>
      <g class="docagent-close-icon" stroke="#faf8f4" stroke-width="2.6" stroke-linecap="round">
        <line x1="17.5" y1="17.5" x2="30.5" y2="30.5"/>
        <line x1="30.5" y1="17.5" x2="17.5" y2="30.5"/>
      </g>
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
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && drawer.dataset.open === "true") setOpen(false);
  });

  root.append(drawer, fab);
  document.body.appendChild(root);
})();
