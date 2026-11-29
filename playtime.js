(() => {
  "use strict";

  const endpoint = "https://brachnoe-rabstvo-bot.peppycanopy4.chatgpt.site/playtime";
  const heartbeat = 30_000;
  let openedAt = Date.now();
  let telegram;
  let sessionId;
  let timer;

  function report(useBeacon = false) {
    if (!sessionId) return;
    const body = JSON.stringify({
      initData: telegram.initData,
      sessionId,
      elapsed: Math.max(0, Date.now() - openedAt),
    });
    if (useBeacon && navigator.sendBeacon?.(endpoint, body)) return;
    fetch(endpoint, {
      method: "POST",
      body,
      credentials: "omit",
      keepalive: true,
    }).catch(() => {});
  }

  function startSession() {
    if (sessionId) return;
    const app = window.Telegram?.WebApp;
    if (!app?.initData || !new URLSearchParams(app.initData).has("signature") || !crypto.randomUUID) return;
    if (telegram !== app) {
      telegram = app;
      telegram.onEvent?.("activated", () => report());
      telegram.onEvent?.("deactivated", () => report(true));
    }
    sessionId = crypto.randomUUID();
    report();
    timer = setInterval(report, heartbeat);
  }

  document.getElementById("telegram-web-app")?.addEventListener("load", startSession, { once: true });
  document.addEventListener("visibilitychange", () => report(document.hidden));
  window.addEventListener("online", () => report());
  window.addEventListener("pagehide", () => {
    report(true);
    clearInterval(timer);
    sessionId = undefined;
  });
  window.addEventListener("pageshow", (event) => {
    if (!event.persisted) return;
    openedAt = Date.now();
    startSession();
  });
  startSession();
})();
