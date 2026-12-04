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
      -webkit-tap-highlight-color: transparent;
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
    /* Pivot commun : bas-centre de la tête, pour écraser / étirer / saluer */
    #docagent-fab .da-hop,
    #docagent-fab .da-body,
    #docagent-fab .da-squash {
      transform-box: fill-box;
      transform-origin: 50% 100%;
    }
    /* Respiration : flotte et gonfle très légèrement */
    #docagent-fab .da-body {
      animation: da-breathe 3.8s ease-in-out infinite;
    }
    #docagent-fab .da-hop {
      transition: transform 0.35s cubic-bezier(0.34, 1.56, 0.64, 1);
    }
    #docagent-fab:hover .da-hop,
    #docagent-fab:focus-visible .da-hop {
      transform: translateY(-3px) scale(1.06);
    }
    #docagent-fab[aria-expanded="true"] .da-hop {
      transform: none;
    }
    #docagent-fab .da-shadow {
      transform-box: fill-box;
      transform-origin: center;
      animation: da-shadow 3.8s ease-in-out infinite;
      transition: transform 0.35s ease, opacity 0.35s ease;
    }
    #docagent-fab:hover .da-shadow {
      animation: none;
      transform: scaleX(0.78);
      opacity: 0.1;
    }
    /* Squash & stretch au clic, salut, réaction à l'ouverture */
    #docagent-fab.da-squish .da-squash { animation: da-squish 0.5s cubic-bezier(0.23, 1, 0.32, 1); }
    #docagent-fab.da-wave .da-squash { animation: da-wave 1.3s ease-in-out; }
    #docagent-fab.da-open-pop .da-squash { animation: da-open-pop 0.55s cubic-bezier(0.34, 1.56, 0.64, 1); }

    /* Yeux : suivi du curseur (JS, attribut transform), regard par défaut, clignement */
    #docagent-fab .da-gaze { animation: da-gaze 7s ease-in-out infinite; }
    #docagent-fab.da-tracking .da-gaze { animation: none; }
    #docagent-fab .da-eye {
      transform-box: fill-box;
      transform-origin: center;
      transition: transform 0.07s ease-in;
    }
    #docagent-fab.da-blink .da-eye { transform: scaleY(0.12); }
    #docagent-fab .da-pills,
    #docagent-fab .da-smile,
    #docagent-fab .da-close {
      transform-box: fill-box;
      transform-origin: center;
      transition: opacity 0.18s ease, transform 0.28s cubic-bezier(0.34, 1.56, 0.64, 1);
    }
    #docagent-fab .da-smile { opacity: 0; transform: scaleY(0.4); }
    #docagent-fab:hover .da-pills,
    #docagent-fab.da-happy .da-pills { opacity: 0; transform: scaleY(0.4); }
    #docagent-fab:hover .da-smile,
    #docagent-fab.da-happy .da-smile { opacity: 1; transform: none; }
    #docagent-fab .da-close { opacity: 0; transform: scale(0.6) rotate(-90deg); }
    #docagent-fab[aria-expanded="true"] .da-look { opacity: 0; }
    #docagent-fab[aria-expanded="true"] .da-close { opacity: 1; transform: none; }
    #docagent-fab .da-look { transition: opacity 0.18s ease; }

    #docagent-fab .da-sparkle {
      transform-box: fill-box;
      transform-origin: center;
      animation: da-sparkle 3.2s ease-in-out infinite;
      transition: opacity 0.2s ease;
    }
    #docagent-fab[aria-expanded="true"] .da-sparkle { opacity: 0; animation: none; }

    /* Infobulle « DocAgent » au survol / focus */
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
    #docagent-fab[aria-expanded="true"]::after,
    #docagent-fab.da-hello::after { opacity: 0; }

    /* Bulle « coucou » quand le visiteur est inactif */
    #docagent-hello {
      position: fixed;
      right: calc(var(--reserve-menu, 0px) + 86px);
      bottom: 46px;
      z-index: 9998;
      max-width: min(240px, calc(100vw - var(--reserve-menu, 0px) - 110px));
      padding: 7px 12px 8px;
      border-radius: 14px 14px 4px 14px;
      border: 1px solid rgba(27, 27, 27, 0.18);
      background: #ffffff;
      color: #1b1b1b;
      font: italic 400 16px/1.15 "Instrument Serif", Georgia, "Times New Roman", serif;
      box-shadow: 0 10px 24px rgba(27, 27, 27, 0.12);
      pointer-events: none;
      opacity: 0;
      transform: translateY(6px) scale(0.92);
      transform-origin: 100% 100%;
      transition: opacity 0.25s ease, transform 0.35s cubic-bezier(0.34, 1.56, 0.64, 1);
    }
    #docagent-hello[data-show="true"] { opacity: 1; transform: none; }

    @keyframes da-breathe {
      0%, 100% { transform: translateY(0) scale(1, 1); }
      50% { transform: translateY(-2.5px) scale(1.015, 1.03); }
    }
    @keyframes da-shadow {
      0%, 100% { transform: scaleX(1); opacity: 0.18; }
      50% { transform: scaleX(0.84); opacity: 0.11; }
    }
    @keyframes da-squish {
      0% { transform: scale(1, 1); }
      22% { transform: scale(1.16, 0.82); }
      48% { transform: scale(0.9, 1.12) translateY(-4px); }
      72% { transform: scale(1.04, 0.97); }
      100% { transform: scale(1, 1); }
    }
    @keyframes da-wave {
      0%, 100% { transform: rotate(0deg); }
      15% { transform: rotate(-9deg) translateY(-2px); }
      32% { transform: rotate(7deg) translateY(-3px); }
      50% { transform: rotate(-6deg) translateY(-2px); }
      68% { transform: rotate(4deg); }
      84% { transform: rotate(-1.5deg); }
    }
    @keyframes da-open-pop {
      0% { transform: scale(1) rotate(0deg); }
      40% { transform: scale(0.86, 1.1) rotate(-8deg) translateY(-3px); }
      100% { transform: scale(1) rotate(0deg); }
    }
    @keyframes da-gaze {
      0%, 100% { transform: translate(0, 0); }
      28% { transform: translate(1.6px, -0.6px); }
      34%, 58% { transform: translate(1.6px, -0.6px); }
      66%, 86% { transform: translate(-1.4px, 0.5px); }
    }
    @keyframes da-sparkle {
      0%, 100% { transform: scale(0.8) rotate(0deg); opacity: 0.6; }
      50% { transform: scale(1.15) rotate(45deg); opacity: 1; }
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
      #docagent-fab *,
      #docagent-fab::after,
      #docagent-hello {
        animation: none !important;
        transition: none !important;
      }
      #docagent-fab:hover .da-hop,
      #docagent-fab:focus-visible .da-hop { transform: none; }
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
  fab.innerHTML = `<svg width="58" height="58" viewBox="0 -6 56 62" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
    <ellipse class="da-shadow" cx="24" cy="51" rx="14" ry="3.2" fill="#1b1b1b"/>
    <g class="da-hop"><g class="da-squash"><g class="da-body">
      <path d="M24 3C36.8 3 45 10.8 45 24.4C45 37.8 36.2 45 23.6 45C11 45 3 37.4 3 24C3 10.6 11.2 3 24 3Z" fill="#1b1b1b" stroke="#faf8f4" stroke-width="1.5"/>
      <path class="da-sparkle" d="M47 -1L48.4 2.6L52 4L48.4 5.4L47 9L45.6 5.4L42 4L45.6 2.6L47 -1Z" fill="#1b1b1b" stroke="#faf8f4" stroke-width="1"/>
      <g class="da-look"><g class="da-track"><g class="da-gaze">
        <g class="da-pills">
          <rect class="da-eye" x="17.5" y="21.5" width="4.6" height="10" rx="2.3" fill="#faf8f4"/>
          <rect class="da-eye" x="27.2" y="21.5" width="4.6" height="10" rx="2.3" fill="#faf8f4"/>
        </g>
        <g class="da-smile" stroke="#faf8f4" stroke-width="3.2" stroke-linecap="round" fill="none">
          <path d="M16.2 27.6C17.4 23.6 21.4 23.6 22.6 27.6"/>
          <path d="M26.2 27.6C27.4 23.6 31.4 23.6 32.6 27.6"/>
        </g>
      </g></g></g>
      <g class="da-close" stroke="#faf8f4" stroke-width="2.6" stroke-linecap="round">
        <line x1="17.5" y1="17.5" x2="30.5" y2="30.5"/>
        <line x1="30.5" y1="17.5" x2="17.5" y2="30.5"/>
      </g>
    </g></g></g>
  </svg>`;

  const hello = document.createElement("div");
  hello.id = "docagent-hello";
  hello.setAttribute("aria-hidden", "true");
  hello.dataset.show = "false";

  const reduceMotion =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const track = fab.querySelector(".da-track");
  const isOpen = () => drawer.dataset.open === "true";

  // Rejoue une animation ponctuelle (squash, salut, pop) en retirant/remettant la classe.
  const timers = {};
  function pulse(cls, ms) {
    if (reduceMotion) return;
    fab.classList.remove(cls);
    void fab.getBoundingClientRect();
    fab.classList.add(cls);
    clearTimeout(timers[cls]);
    timers[cls] = setTimeout(() => fab.classList.remove(cls), ms);
  }

  // Clignement naturel : intervalle aléatoire, jamais plus d'une fois toutes les 3 s.
  (function scheduleBlink() {
    setTimeout(() => {
      if (!document.hidden && !isOpen()) {
        fab.classList.add("da-blink");
        setTimeout(() => fab.classList.remove("da-blink"), 150);
      }
      scheduleBlink();
    }, 3200 + Math.random() * 4300);
  })();

  // Les yeux suivent le curseur sur la page.
  let pointer = null;
  let raf = 0;
  function updateGaze() {
    raf = 0;
    if (!pointer || isOpen()) return;
    const r = fab.getBoundingClientRect();
    const dx = pointer.x - (r.left + r.width / 2);
    const dy = pointer.y - (r.top + r.height / 2);
    const dist = Math.hypot(dx, dy) || 1;
    const reach = Math.min(1, dist / 160);
    const tx = (dx / dist) * 3 * reach;
    const ty = (dy / dist) * 2.4 * reach;
    track.setAttribute("transform", `translate(${tx.toFixed(2)} ${ty.toFixed(2)})`);
  }
  if (!reduceMotion) {
    window.addEventListener(
      "pointermove",
      (e) => {
        if (e.pointerType && e.pointerType !== "mouse") return;
        pointer = { x: e.clientX, y: e.clientY };
        fab.classList.add("da-tracking");
        if (!raf) raf = requestAnimationFrame(updateGaze);
      },
      { passive: true },
    );
    document.addEventListener("mouseleave", () => {
      pointer = null;
      track.removeAttribute("transform");
      fab.classList.remove("da-tracking");
    });
  }

  // « Coucou » discret après 20 à 30 s d'inactivité, 3 fois au plus par page.
  const greetings = ["Une question ?", "Je connais toutes les fiches.", "Besoin d'un guide ?"];
  let greetCount = 0;
  let idleTimer = 0;
  let hideHelloTimer = 0;
  function hideHello() {
    hello.dataset.show = "false";
    fab.classList.remove("da-hello");
  }
  function armIdle() {
    clearTimeout(idleTimer);
    if (reduceMotion || greetCount >= 3) return;
    idleTimer = setTimeout(greet, 20000 + Math.random() * 10000);
  }
  function greet() {
    if (document.hidden || isOpen() || fab.matches(":hover")) return armIdle();
    hello.textContent = greetings[greetCount % greetings.length];
    greetCount += 1;
    hello.dataset.show = "true";
    fab.classList.add("da-hello");
    pulse("da-wave", 1300);
    pulse("da-happy", 1400);
    clearTimeout(hideHelloTimer);
    hideHelloTimer = setTimeout(hideHello, 4200);
    armIdle();
  }
  ["pointerdown", "keydown", "scroll", "wheel", "touchstart"].forEach((type) =>
    window.addEventListener(type, armIdle, { passive: true }),
  );
  armIdle();

  let loaded = false;
  function setOpen(next) {
    drawer.dataset.open = next ? "true" : "false";
    fab.setAttribute("aria-expanded", next ? "true" : "false");
    fab.setAttribute(
      "aria-label",
      next ? "Fermer DocAgent" : "Ouvrir DocAgent, l'assistant du musée",
    );
    hideHello();
    if (next && !loaded) {
      iframe.src = embedUrl;
      loaded = true;
    }
    if (next) {
      pulse("da-open-pop", 550);
    } else {
      // Retour content : petit rebond et yeux plissés en sourire.
      pulse("da-squish", 500);
      pulse("da-happy", 1100);
      fab.focus();
    }
  }

  fab.addEventListener("pointerdown", () => pulse("da-squish", 500));
  fab.addEventListener("click", () => setOpen(!isOpen()));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && isOpen()) setOpen(false);
  });

  root.append(drawer, hello, fab);
  document.body.appendChild(root);
})();
