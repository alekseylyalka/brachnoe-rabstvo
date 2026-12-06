"use strict";

window.WeddingLeaderboard = class WeddingLeaderboard {
  static endpoint = "https://brachnoe-rabstvo-bot.peppycanopy4.chatgpt.site";
  static number = new Intl.NumberFormat("ru-RU");

  constructor({readLocal,writeLocal,onScore}) {
    this.readLocal = readLocal;
    this.writeLocal = writeLocal;
    this.onScore = onScore;
    const byId = id => document.getElementById(id);
    this.menu = byId("main-menu");
    this.dialog = byId("leaderboard");
    this.table = byId("leaderboard-table");
    this.status = byId("leaderboard-status");
    this.syncStatus = byId("leaderboard-sync-status");
    this.retry = byId("leaderboard-retry");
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
      this.renderRanking(this.ranking ?? []);
      this.showStatus(this.status,this.ranking ? "Обновляем рейтинг…" : "Загружаем рейтинг…");
      this.dialog.showModal();
      this.updateRanking();
    });
    this.retry.addEventListener("click",() => this.updateRanking());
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
    this.hasAccount = hasPlayer;
    this.storageKey = hasPlayer ? `leaderboard-${player.id}` : "leaderboard-device";
    this.canSync = hasPlayer && params.has("signature");
    const ranking = hasPlayer ? this.readLocal(this.storageKey+"-table",null) : null;
    if (this.validRanking(ranking)) this.ranking = ranking;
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
      this.syncPending();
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

  async request(path,fields,timeoutMs = 8000) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(),timeoutMs);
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
    this.onScore();
  }

  syncPending() {
    if (!this.storageKey) return;
    this.mergeLocalScore(this.readLocal(this.storageKey,null));
    if ((!this.registered && this.nickname) || this.score > this.syncedScore) this.syncProfile();
  }

  updateRanking() {
    this.profileDenied = false;
    this.syncPending();
    this.refresh();
  }

  showPendingScore() {
    let message = "";
    if (this.score > this.syncedScore) {
      const score = WeddingLeaderboard.number.format(this.score);
      message = `Твой результат ${score} сохранён и ждёт синхронизации.`;
    } else if (this.nickname && !this.registered) {
      message = "Ник сохранён и ждёт синхронизации.";
    }
    this.showStatus(this.syncStatus,message);
  }

  async syncProfile() {
    if (!this.canSync || this.profileDenied || this.syncing) return;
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
      const rankingChanged = !this.registered || profile.score > this.syncedScore;
      this.registered = true;
      this.syncedScore = profile.score;
      this.score = Math.max(this.score,profile.score);
      this.saveLocal();
      this.finishEntry();
      if (this.dialog.open && rankingChanged) {
        if (this.loading) this.refreshAfterProfile = true;
        else this.refresh();
      }
      updated = true;
    } catch (error) {
      if (error.status === 403) this.profileDenied = true;
      this.showNickname();
    } finally {
      clearTimeout(this.entryTimeout);
      this.syncing = false;
      const newNickname = !this.registered && this.nickname && this.nickname !== nickname;
      if (newNickname || updated && this.score > this.syncedScore) this.syncProfile();
    }
  }

  validRanking(rows) {
    return Array.isArray(rows) && rows.length <= 10 && rows.every(row =>
      typeof row?.nickname === "string" && Number.isSafeInteger(row?.score) && row.score >= 0);
  }

  renderRanking(rows) {
    const entries = rows.map(({nickname,score}) => {
      const row = document.createElement("tr");
      row.insertCell().textContent = nickname;
      row.insertCell().textContent = WeddingLeaderboard.number.format(score);
      return row;
    });
    this.table.tBodies[0].replaceChildren(...entries);
    this.table.hidden = entries.length === 0;
  }

  async loadRanking() {
    try {
      return await this.request("/leaderboard",undefined,5000);
    } catch (error) {
      if (!this.dialog.open || (error.status >= 400 && error.status < 500 && error.status !== 429)) throw error;
      await new Promise(resolve => setTimeout(resolve,400));
      if (!this.dialog.open) throw error;
      return this.request("/leaderboard",undefined,7000);
    }
  }

  async refresh() {
    if (this.loading) return;
    this.showPendingScore();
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
    this.retry.disabled = true;
    try {
      const rows = await this.loadRanking();
      if (!this.validRanking(rows)) throw new Error("Invalid leaderboard");
      this.ranking = rows;
      this.writeLocal(this.storageKey+"-table",rows);
      this.renderRanking(rows);
      this.botLink.hidden = true;
      this.retry.hidden = true;
      this.showStatus(this.status,rows.length ? "" : "В рейтинге пока никого нет.");
    } catch (error) {
      const cached = this.ranking?.length;
      const failure = error.status === 403 ? "Открой игру заново через бота в Telegram." : "Не удалось загрузить рейтинг.";
      this.showStatus(this.status,cached ? "Показан последний загруженный рейтинг." : failure);
      this.retry.hidden = error.status === 403;
      this.botLink.hidden = false;
    } finally {
      this.loading = false;
      this.retry.disabled = false;
      this.showPendingScore();
      if (this.refreshAfterProfile) {
        this.refreshAfterProfile = false;
        if (this.dialog.open) this.refresh();
      }
    }
  }
};
