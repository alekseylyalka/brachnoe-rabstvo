"use strict";

window.WeddingLeaderboard = class WeddingLeaderboard {
  static endpoint = "https://brachnoe-rabstvo-bot.peppycanopy4.chatgpt.site";
  static number = new Intl.NumberFormat("ru-RU");

  constructor({readLocal,writeLocal}) {
    this.readLocal = readLocal;
    this.writeLocal = writeLocal;
    const byId = id => document.getElementById(id);
    this.menu = byId("main-menu");
    this.dialog = byId("leaderboard");
    this.table = byId("leaderboard-table");
    this.status = byId("leaderboard-status");
    this.botLink = byId("leaderboard-in-bot");
    this.prompt = byId("player-nickname");
    this.form = byId("player-nickname-form");
    this.input = byId("player-nickname-input");
    this.promptStatus = byId("player-nickname-status");
    const launch = new URLSearchParams(location.hash.slice(1));
    this.initData = window.Telegram?.WebApp?.initData || launch.get("tgWebAppData") || "";
    this.score = 0;
    this.syncedScore = 0;

    byId("menu-leaderboard").addEventListener("click",() => {
      this.table.hidden = true;
      this.showStatus(this.status,"Загружаем рейтинг…");
      this.dialog.showModal();
      this.refresh();
    });
    this.botLink.addEventListener("click",event => {
      const telegram = window.Telegram?.WebApp;
      if (!this.storageKey || typeof telegram?.openTelegramLink !== "function") return;
      telegram.openTelegramLink(this.botLink.href);
      event.preventDefault();
    });
    this.prompt.addEventListener("cancel",event => event.preventDefault());
    this.form.addEventListener("submit",event => {
      event.preventDefault();
      const nickname = this.input.value.trim();
      if (!nickname || nickname.length > 32 || /[\p{Cc}\p{Bidi_Control}\u2028\u2029]/u.test(nickname)) {
        this.showStatus(this.promptStatus,"Введи ник длиной до 32 символов без переносов строк.");
        this.input.focus();
        return;
      }
      this.nickname = nickname;
      this.saveLocal();
      this.finishEntry();
      this.syncProfile();
    });

    if (!this.initData && !launch.has("tgWebAppData") && !launch.has("tgWebAppPlatform")) {
      this.setReady(true);
      return;
    }
    const params = new URLSearchParams(this.initData);
    let player;
    try { player = JSON.parse(params.get("user")); } catch { /* The server also validates the signed data. */ }
    const hasPlayer = Number.isSafeInteger(player?.id) && player.id > 0;
    this.storageKey = hasPlayer ? `leaderboard-${player.id}` : "leaderboard-device";
    this.canSync = hasPlayer && params.has("signature");
    const saved = this.readLocal(this.storageKey,null);
    this.mergeLocalScore(saved);
    this.registered = saved?.registered === true;
    this.nickname = typeof saved?.nickname === "string" ? saved.nickname : undefined;
    this.setReady(this.registered || Boolean(this.nickname));
    if (!this.ready) {
      if (this.canSync) {
        this.entryTimeout = setTimeout(() => this.showNickname(),2500);
      } else {
        this.showNickname();
      }
    }
    this.syncProfile();

    const resume = () => {
      if (document.hidden) return;
      this.mergeLocalScore(this.readLocal(this.storageKey,null));
      if ((!this.registered && this.nickname) || this.score > this.syncedScore) this.syncProfile();
      if (this.dialog.open) this.refresh();
    };
    window.addEventListener("online",resume);
    document.addEventListener("visibilitychange",resume);
    setInterval(resume,15000);
  }

  setReady(ready) {
    this.ready = ready;
    this.menu.inert = !ready;
  }

  showStatus(element,message) {
    element.textContent = message;
    element.hidden = !message;
  }

  showNickname() {
    if (!this.ready && !this.prompt.open) this.prompt.showModal();
  }

  finishEntry() {
    clearTimeout(this.entryTimeout);
    this.setReady(true);
    if (this.prompt.open) this.prompt.close();
  }

  async request(path,fields) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(),8000);
    try {
      const response = await fetch(WeddingLeaderboard.endpoint+path,{
        method:"POST",
        credentials:"omit",
        body:JSON.stringify({initData:this.initData,...fields}),
        keepalive:path === "/game-profile",
        signal:controller.signal
      });
      if (!response.ok) throw Object.assign(new Error("Leaderboard request failed"),{status:response.status});
      return await response.json();
    } finally {
      clearTimeout(timeout);
    }
  }

  saveLocal() {
    this.mergeLocalScore(this.readLocal(this.storageKey,null));
    this.writeLocal(this.storageKey,{registered:this.registered,nickname:this.nickname,score:this.score});
  }

  mergeLocalScore(saved) {
    if (Number.isSafeInteger(saved?.score) && saved.score > this.score) this.score = saved.score;
  }

  record(score) {
    if (!this.storageKey || !Number.isSafeInteger(score) || score <= this.score) return;
    this.score = score;
    this.saveLocal();
    this.syncProfile();
  }

  async syncProfile() {
    if (!this.canSync || this.syncing) return;
    const nickname = this.registered ? undefined : this.nickname;
    this.syncing = true;
    let updated = false;
    try {
      const profile = await this.request("/game-profile",{nickname,score:this.score});
      if (profile === null) {
        this.showNickname();
        return;
      }
      if (!Number.isSafeInteger(profile?.score) || profile.score < 0) throw new Error("Invalid game profile");
      this.registered = true;
      this.syncedScore = profile.score;
      this.score = Math.max(this.score,profile.score);
      this.saveLocal();
      this.finishEntry();
      if (this.dialog.open) this.refresh();
      updated = true;
    } catch (error) {
      if (error.status === 403) this.canSync = false;
      this.showNickname();
    } finally {
      clearTimeout(this.entryTimeout);
      this.syncing = false;
      const newNickname = !this.registered && this.nickname && this.nickname !== nickname;
      if (newNickname || updated && this.score > this.syncedScore) this.syncProfile();
    }
  }

  async refresh() {
    if (this.loading) return;
    if (!this.storageKey) {
      this.showStatus(this.status,"Рейтинг доступен при запуске игры через бота в Telegram.");
      this.botLink.hidden = false;
      return;
    }
    if (!this.canSync) {
      this.showStatus(this.status,"Рейтинг доступен после подтверждения аккаунта Telegram.");
      this.botLink.hidden = false;
      return;
    }
    this.loading = true;
    try {
      const rows = await this.request("/leaderboard");
      const entries = rows.map(({nickname,score}) => {
        const row = document.createElement("tr");
        row.insertCell().textContent = nickname;
        row.insertCell().textContent = WeddingLeaderboard.number.format(score);
        return row;
      });
      this.table.tBodies[0].replaceChildren(...entries);
      this.table.hidden = !entries.length;
      this.botLink.hidden = true;
      this.showStatus(this.status,entries.length ? "" : "В рейтинге пока никого нет.");
    } catch (error) {
      this.showStatus(this.status,error.status === 403 ? "Открой игру заново через бота в Telegram." : "Не удалось загрузить рейтинг.");
      this.botLink.hidden = false;
    } finally {
      this.loading = false;
    }
  }
};
