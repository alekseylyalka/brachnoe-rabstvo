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
    this.prompt = byId("player-nickname");
    this.title = byId("player-nickname-title");
    this.form = byId("player-nickname-form");
    this.input = byId("player-nickname-input");
    this.saveButton = this.form.querySelector("button");
    this.promptStatus = byId("player-nickname-status");
    this.retry = byId("player-profile-retry");
    this.initData = window.Telegram?.WebApp?.initData;
    this.score = 0;
    this.syncedScore = 0;

    byId("menu-leaderboard").addEventListener("click",() => {
      this.table.hidden = true;
      this.showStatus(this.status,"Загружаем рейтинг…");
      this.dialog.showModal();
      this.refresh();
    });
    this.prompt.addEventListener("cancel",event => event.preventDefault());
    this.form.addEventListener("submit",event => {
      event.preventDefault();
      const nickname = this.input.value.trim();
      if (!nickname) {
        this.showStatus(this.promptStatus,"Введи ник.");
        this.input.focus();
        return;
      }
      this.syncProfile(nickname);
    });
    this.retry.addEventListener("click",() => this.syncProfile());

    if (!this.initData && !new URLSearchParams(location.hash.slice(1)).has("tgWebAppData")) {
      this.setReady(true);
      return;
    }
    const params = new URLSearchParams(this.initData);
    let player;
    try { player = JSON.parse(params.get("user")); } catch { /* The server also validates the signed data. */ }
    if (!params.has("signature") || !Number.isSafeInteger(player?.id) || player.id <= 0) {
      this.setReady(false);
      this.showPrompt(false,"Открой игру заново через бота в Telegram.");
      return;
    }

    this.storageKey = `leaderboard-${player.id}`;
    const saved = this.readLocal(this.storageKey,null);
    this.mergeLocalScore(saved);
    this.setReady(saved?.registered === true);
    this.syncProfile();

    const resume = () => {
      if (document.hidden) return;
      this.mergeLocalScore(this.readLocal(this.storageKey,null));
      if (!this.retry.hidden || this.score > this.syncedScore) this.syncProfile();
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

  showPrompt(needsNickname,message = "",canRetry = false) {
    this.title.textContent = needsNickname ? "Введи ник" : "Подключение к Telegram";
    this.form.hidden = !needsNickname;
    this.retry.hidden = !canRetry;
    this.showStatus(this.promptStatus,message);
    if (!this.prompt.open) this.prompt.showModal();
  }

  async request(path,fields) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(),8000);
    try {
      const response = await fetch(WeddingLeaderboard.endpoint+path,{
        method:"POST",
        credentials:"omit",
        body:JSON.stringify({initData:this.initData,...fields}),
        keepalive:true,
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
    this.writeLocal(this.storageKey,{registered:this.ready,score:this.score});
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

  async syncProfile(nickname) {
    if (this.syncing) return;
    this.syncing = true;
    this.saveButton.disabled = this.input.disabled = this.retry.disabled = true;
    if (this.prompt.open) this.showStatus(this.promptStatus,nickname === undefined ? "Подключаемся…" : "Сохраняем…");
    let synced = false;
    try {
      const profile = await this.request("/game-profile",{nickname,score:this.score});
      if (profile === null) {
        this.setReady(false);
        this.saveLocal();
        this.showPrompt(true);
        return;
      }
      this.setReady(true);
      this.syncedScore = profile.score;
      this.score = Math.max(this.score,profile.score);
      this.saveLocal();
      if (this.prompt.open) this.prompt.close();
      if (this.dialog.open) this.refresh();
      synced = true;
    } catch (error) {
      if (this.ready) return;
      if (error.status === 403) {
        this.showPrompt(false,"Открой игру заново через бота в Telegram.");
      } else if (nickname !== undefined) {
        this.showPrompt(true,error.status === 400 ? "Введи ник длиной до 32 символов без переносов строк." : "Не удалось сохранить ник. Попробуй ещё раз.");
      } else {
        this.showPrompt(false,"Не удалось подключиться. Попробуй ещё раз.",true);
      }
    } finally {
      this.syncing = false;
      this.saveButton.disabled = this.input.disabled = this.retry.disabled = false;
      if (this.prompt.open && !this.form.hidden) this.input.focus({preventScroll:true});
      if (synced && this.score > this.syncedScore) this.syncProfile();
    }
  }

  async refresh() {
    if (this.loading) return;
    if (!this.storageKey) {
      this.showStatus(this.status,"Рейтинг доступен при запуске игры через бота в Telegram.");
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
      this.showStatus(this.status,entries.length ? "" : "В рейтинге пока никого нет.");
    } catch (error) {
      this.showStatus(this.status,error.status === 403 ? "Открой игру заново через бота в Telegram." : "Не удалось загрузить рейтинг.");
    } finally {
      this.loading = false;
    }
  }
};
