/* 血染钟楼 · 联机客户端
 * 服务端权威；客户端只渲染 snapshot 并发送意图。
 */
(function () {
  "use strict";

  const D = window.BOTC_DATA;
  const ROLES = D.ROLES;
  const TYPES = D.TYPES;
  const SESSION_KEY = "botc_online_session";
  const NAME_KEY = "botc_online_name";
  const CLIENT_KEY = "botc_online_client_id";
  const PARTY_ROOM_KEY = "botc_party_room";
  const PARTY_MODE = !!window.__PARTY_MODE__;
  const P2P_MODE = !!window.__P2P_MODE__;
  const RTC_ICE = {
    iceServers: [
      { urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] }
    ]
  };

  function getClientId() {
    let id = localStorage.getItem(CLIENT_KEY);
    if (!id) {
      id = "c" + Math.random().toString(36).slice(2) + Date.now().toString(36);
      localStorage.setItem(CLIENT_KEY, id);
    }
    return id;
  }

  const $ = (sel) => document.querySelector(sel);
  const state = {
    ws: null,
    connected: false,
    connecting: false,
    token: null,
    room: null,
    you: null,
    game: null,
    st: null,
    prompt: null,
    chat: [],
    modal: null,
    lastOpenedKey: "",
    dismissedPromptKey: "",
    nightSelected: [],
    impSelected: null,
    mayorSelected: null,
    reconnectTimer: null,
    // P2P transport state is separate from "connected": MQTT signaling may be
    // reachable while a guest is temporarily reconnecting its data channel.
    p2pStatus: "",
    p2pAttempt: 0,
    p2pMessage: "",
    wakeLock: null,
    roomFromUrl: "",
    clientId: getClientId(),
    partyRoom: null,
    scheduleWs: null,
    scheduleQueue: [],
    schedule: [],
    installPrompt: null,
    homeStep: "cover",
    voice: {
      joined: false,
      muted: false,
      localStream: null,
      peers: new Map(),
      audioContext: null,
      analysers: new Map(),
      speaking: {},
      timer: null
    }
  };

  const els = {};

  function esc(value) {
    return String(value).replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[ch]));
  }
  function roleName(id) {
    return ROLES[id] ? ROLES[id].name : "未知角色";
  }
  function roleType(id) {
    return ROLES[id] ? ROLES[id].type : "townsfolk";
  }
  function roleColor(id) {
    return TYPES[roleType(id)] ? TYPES[roleType(id)].color : "#3d4354";
  }
  /* 原创角色徽记：来自 art/emblems.js。旧版/无美术资源时回退到原字符。 */
  function roleIcon(id, fallback) {
    if (window.BOTC_ART && typeof window.BOTC_ART.icon === "function") {
      const svg = window.BOTC_ART.icon(id);
      if (svg) return svg;
    }
    return fallback == null ? "?" : fallback;
  }
  function centerIconHtml(symbol) {
    if (window.BOTC_ART && typeof window.BOTC_ART.centerIcon === "function") {
      const svg = window.BOTC_ART.centerIcon(symbol);
      if (svg) return svg;
    }
    return esc(symbol);
  }
  function typeLabel(type) {
    return TYPES[type] ? TYPES[type].label : type;
  }
  function teamLabel(team) {
    return team === "evil" ? "邪恶阵营" : "善良阵营";
  }
  function roleNightLabel(role) {
    if (!role) return "";
    if (role.night === "first") return "首夜";
    if (role.night === "other") return "后续夜晚";
    if (role.night === "both") return "每晚";
    return "被动 / 白天";
  }
  function getEnginePlayer(engineId) {
    return (state.room?.players || []).find((p) => p.engineId === engineId) || null;
  }
  function getPublicPlayer(engineId) {
    return (state.room?.players || []).find((p) => p.engineId === engineId) || null;
  }

  /* ============================================================
     Boot / socket
     ============================================================ */

  function init() {
    els.coverScreen = $("#coverScreen");
    els.homeScreen = $("#homeScreen");
    els.lobbyScreen = $("#lobbyScreen");
    els.gameScreen = $("#gameScreen");
    els.phasePill = $("#phasePill");
    els.connBadge = $("#connBadge");
    els.voiceBtn = $("#voiceBtn");
    els.scheduleBtn = $("#scheduleBtn");
    els.copyBtn = $("#copyBtn");
    els.rulesBtn = $("#rulesBtn");
    els.leaveBtn = $("#leaveBtn");
    els.brandBtn = $("#brandBtn");
    els.stName = $("#stName");
    els.joinName = $("#joinName");
    els.joinCode = $("#joinCode");
    els.createRoomBtn = $("#createRoomBtn");
    els.joinRoomBtn = $("#joinRoomBtn");
    els.lobbyCode = $("#lobbyCode");
    els.lobbyRoleLabel = $("#lobbyRoleLabel");
    els.lobbyCount = $("#lobbyCount");
    els.lobbyPlayerList = $("#lobbyPlayerList");
    els.lobbyHint = $("#lobbyHint");
    els.lobbyCopyBtn = $("#lobbyCopyBtn");
    els.startGameBtn = $("#startGameBtn");
    els.readyBtn = $("#readyBtn");
    els.lobbyChatList = $("#lobbyChatList");
    els.lobbyChatForm = $("#lobbyChatForm");
    els.lobbyChatInput = $("#lobbyChatInput");
    els.boardKicker = $("#boardKicker");
    els.boardTitle = $("#boardTitle");
    els.boardAlive = $("#boardAlive");
    els.boardPhase = $("#boardPhase");
    els.onlineBoard = $("#onlineBoard");
    els.onlineCenter = $("#onlineCenter");
    els.onlineActionBar = $("#onlineActionBar");
    els.selfPanel = $("#selfPanel");
    els.actionPanel = $("#actionPanel");
    els.stPanel = $("#stPanel");
    els.gameChatList = $("#gameChatList");
    els.gameChatForm = $("#gameChatForm");
    els.gameChatInput = $("#gameChatInput");
    els.modalRoot = $("#modalRoot");
    els.toastRoot = $("#toastRoot");
    els.voiceAudio = $("#voiceAudio");
    els.mobileUrl = $("#mobileUrl");
    els.qrImage = $("#qrImage");
    els.copyMobileBtn = $("#copyMobileBtn");
    els.installBtn = $("#installBtn");
    els.mobileHint = $("#mobileHint");
    els.coverStartBtn = $("#coverStartBtn");
    els.coverRulesBtn = $("#coverRulesBtn");
    els.roleSelect = $("#roleSelect");
    els.stFormCard = $("#stFormCard");
    els.playerFormCard = $("#playerFormCard");
    els.homeBackBtn = $("#homeBackBtn");
    els.stBackBtn = $("#stBackBtn");
    els.playerBackBtn = $("#playerBackBtn");
    els.choosePlayerBtn = $("#choosePlayerBtn");
    els.chooseStBtn = $("#chooseStBtn");
    els.backBtn = $("#backBtn");

    state.roomFromUrl = new URLSearchParams(location.search).get("room") || "";
    state.homeStep = state.roomFromUrl ? "player" : "cover";
    state.token = localStorage.getItem(SESSION_KEY) || null;
    state.partyRoom = localStorage.getItem(PARTY_ROOM_KEY) || null;
    const savedName = localStorage.getItem(NAME_KEY) || "";
    els.stName.value = savedName || "";
    els.joinName.value = savedName || "";
    els.joinCode.value = state.roomFromUrl.toUpperCase();

    if (PARTY_MODE) document.getElementById("localLink")?.classList.add("hidden");
    if (P2P_MODE) {
      document.body.classList.add("p2p-mode");
      document.getElementById("localLink")?.classList.add("hidden");
      document.getElementById("scheduleBtn")?.classList.add("hidden");
    }
    bindEvents();
    initMobileCard();
    registerServiceWorker();
    render();
    connect();
  }

  function bindEvents() {
    els.coverStartBtn.addEventListener("click", () => setHomeStep("choose"));
    els.coverRulesBtn.addEventListener("click", openRules);
    els.choosePlayerBtn.addEventListener("click", () => setHomeStep("player"));
    els.chooseStBtn.addEventListener("click", () => setHomeStep("st"));
    els.homeBackBtn.addEventListener("click", () => setHomeStep("cover"));
    els.stBackBtn.addEventListener("click", () => setHomeStep("choose"));
    els.playerBackBtn.addEventListener("click", () => setHomeStep("choose"));
    els.backBtn.addEventListener("click", confirmLeave);
    els.createRoomBtn.addEventListener("click", () => {
      const name = els.stName.value.trim() || "说书人";
      localStorage.setItem(NAME_KEY, name);
      if (PARTY_MODE) return createPartyRoom(name);
      send("room:create", { name });
    });
    els.joinRoomBtn.addEventListener("click", () => {
      const name = els.joinName.value.trim() || "玩家";
      const code = els.joinCode.value.trim().toUpperCase();
      if (!code) return showToast("请输入房间码。", "error");
      localStorage.setItem(NAME_KEY, name);
      if (PARTY_MODE) return joinPartyRoom(code, name);
      send("room:join", { name, code });
    });
    els.joinCode.addEventListener("input", () => {
      els.joinCode.value = els.joinCode.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
    });
    els.joinCode.addEventListener("keydown", (e) => {
      if (e.key === "Enter") els.joinRoomBtn.click();
    });

    els.startGameBtn.addEventListener("click", () => send("room:start", {}));
    els.readyBtn.addEventListener("click", () => {
      if (!state.you || state.you.isSt) return;
      send("room:ready", { ready: !state.you.ready });
    });
    els.lobbyCopyBtn.addEventListener("click", copyInvite);
    els.copyBtn.addEventListener("click", copyInvite);
    els.leaveBtn.addEventListener("click", confirmLeave);
    els.rulesBtn.addEventListener("click", openRules);
    els.voiceBtn.addEventListener("click", openVoiceRoom);
    els.scheduleBtn.addEventListener("click", openSchedule);
    els.brandBtn.addEventListener("click", () => {
      if (state.room) return showToast("你正在房间中；如需退出，点左上角“返回”。", "gold");
      setHomeStep(state.homeStep === "cover" ? "choose" : "cover");
    });

    els.lobbyChatForm.addEventListener("submit", (e) => {
      e.preventDefault();
      sendChat(els.lobbyChatInput);
    });
    els.gameChatForm.addEventListener("submit", (e) => {
      e.preventDefault();
      sendChat(els.gameChatInput);
    });

    els.onlineActionBar.addEventListener("click", (e) => {
      const actionBtn = e.target.closest("[data-action]");
      if (actionBtn) { handleAction(actionBtn.dataset.action); return; }
      const stBtn = e.target.closest("[data-st-action]");
      if (stBtn) handleStAction(stBtn.dataset.stAction);
    });
    els.actionPanel.addEventListener("click", (e) => {
      const actionBtn = e.target.closest("[data-action]");
      if (actionBtn) { handleAction(actionBtn.dataset.action); return; }
      const stBtn = e.target.closest("[data-st-action]");
      if (stBtn) handleStAction(stBtn.dataset.stAction);
    });
    els.onlineBoard.addEventListener("click", (e) => {
      const actionBtn = e.target.closest("[data-action]");
      if (actionBtn) { handleAction(actionBtn.dataset.action); return; }
      const stBtn = e.target.closest("[data-st-action]");
      if (stBtn) handleStAction(stBtn.dataset.stAction);
    });
    els.stPanel.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-st-action]");
      if (btn) handleStAction(btn.dataset.stAction);
    });

    els.modalRoot.addEventListener("click", (e) => {
      if (e.target.classList.contains("modal-overlay") && state.modal?.dismissible) {
        closeModal();
        return;
      }
      const action = e.target.closest("[data-action]");
      if (action) {
        if (action.dataset.action === "close") closeModal();
        else state.modal?.handlers?.[action.dataset.action]?.(action);
        return;
      }
      const target = e.target.closest("[data-engine-id]");
      if (target) {
        state.modal?.onTarget?.(target.dataset.engineId);
        return;
      }
      const vote = e.target.closest("[data-vote]");
      if (vote) {
        state.modal?.onVote?.(vote.dataset.vote);
        return;
      }
      const role = e.target.closest("[data-role-id]");
      if (role) state.modal?.onRole?.(role.dataset.roleId);
      const scheduleBtn = e.target.closest("[data-schedule-action]");
      if (scheduleBtn) {
        handleScheduleAction(scheduleBtn.dataset.scheduleAction, scheduleBtn.dataset.slotId);
      }
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && state.modal?.dismissible) closeModal();
    });
  }

  function makeSocket(url) {
    if (P2P_MODE && window.P2PTransport) return new window.P2PTransport(url);
    return new WebSocket(url);
  }

function randomRoomCode() {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let code = "";
    for (let i = 0; i < 6; i += 1) code += chars[Math.floor(Math.random() * chars.length)];
    return code;
  }

  function openPartySocket(code, action) {
    if (state.ws) {
      try { state.ws.close(); } catch (e) { /* ignore */ }
    }
    state.partyRoom = code;
    localStorage.setItem(PARTY_ROOM_KEY, code);
    const proto = location.protocol === "https:" ? "wss:" : "ws:";
    const ws = new WebSocket(`${proto}//${location.host}/parties/room/${encodeURIComponent(code)}`);
    state.ws = ws;
    state.connecting = true;
    ws.onopen = () => {
      state.connecting = false;
      state.connected = true;
      renderConnection();
      if (action) {
        ws.send(JSON.stringify({ type: action.type, ...action.payload }));
      } else if (state.token) {
        ws.send(JSON.stringify({ type: "session:resume", token: state.token }));
      }
      connectScheduleSocket();
      render();
    };
    ws.onmessage = (event) => {
      let msg;
      try { msg = JSON.parse(event.data); } catch (e) { return; }
      handleServerMessage(msg);
    };
    ws.onclose = () => {
      state.connecting = false;
      state.connected = false;
      if (!state.partyRoom) {
        state.connected = true;
        renderConnection();
        render();
        return;
      }
      renderConnection();
      if (state.partyRoom === code && state.token) {
        clearTimeout(state.reconnectTimer);
        state.reconnectTimer = setTimeout(() => openPartySocket(code, null), 1600);
      }
    };
    ws.onerror = () => {
      state.connecting = false;
    };
  }

  function createPartyRoom(name) {
    state.token = null;
    localStorage.removeItem(SESSION_KEY);
    const code = randomRoomCode();
    openPartySocket(code, { type: "room:create", payload: { name } });
  }

  function joinPartyRoom(code, name) {
    state.token = null;
    localStorage.removeItem(SESSION_KEY);
    openPartySocket(code, { type: "room:join", payload: { name } });
  }

  function maybeResumeParty() {
    if (!state.token) return;
    const room = state.partyRoom || localStorage.getItem(PARTY_ROOM_KEY);
    if (!room) return;
    state.partyRoom = room;
    openPartySocket(room, null);
  }

  function connectScheduleSocket() {
    if (!PARTY_MODE) return;
    if (state.scheduleWs && (state.scheduleWs.readyState === 0 || state.scheduleWs.readyState === 1)) return;
    const proto = location.protocol === "https:" ? "wss:" : "ws:";
    const ws = new WebSocket(`${proto}//${location.host}/parties/schedule/global`);
    state.scheduleWs = ws;
    ws.onopen = () => {
      const queued = state.scheduleQueue.splice(0);
      for (const item of queued) ws.send(JSON.stringify(item));
      ws.send(JSON.stringify({ type: "schedule:list" }));
    };
    ws.onmessage = (event) => {
      let msg;
      try { msg = JSON.parse(event.data); } catch (e) { return; }
      if (msg.type === "schedule:update") {
        state.schedule = Array.isArray(msg.slots) ? msg.slots : [];
        if (state.modal?.key === "schedule") renderScheduleList();
      } else if (msg.type === "error") {
        showToast(msg.message || "排班操作失败。", "error");
      }
    };
    ws.onclose = () => {
      setTimeout(connectScheduleSocket, 2500);
    };
  }

  function sendSchedule(type, payload = {}) {
    if (!PARTY_MODE) return send(type, payload);
    if (state.scheduleWs?.readyState === 1) {
      state.scheduleWs.send(JSON.stringify({ type, ...payload }));
    } else {
      state.scheduleQueue.push({ type, ...payload });
      connectScheduleSocket();
    }
    return true;
  }

function connect() {
    if (PARTY_MODE) {
      state.connected = true;
      state.connecting = false;
      connectScheduleSocket();
      maybeResumeParty();
      renderConnection();
      render();
      return;
    }
    if (state.connecting) return;
    if (state.ws && (state.ws.readyState === 0 || state.ws.readyState === 1)) return;
    state.connecting = true;
    const proto = location.protocol === "https:" ? "wss:" : "ws:";
    const ws = makeSocket(`${proto}//${location.host}`);
    state.ws = ws;
    if (P2P_MODE && ws && "onstatus" in ws) {
      ws.onstatus = handleP2PStatus;
    }

    ws.onopen = () => {
      state.connecting = false;
      state.connected = true;
      if (P2P_MODE) {
        state.p2pStatus = "";
        state.p2pAttempt = 0;
        state.p2pMessage = "";
      }
      renderConnection();
      if (state.token) send("session:resume", { token: state.token });
      else render();
    };
    ws.onmessage = (event) => {
      let msg;
      try { msg = JSON.parse(event.data); } catch (e) { return; }
      handleServerMessage(msg);
    };
    ws.onclose = () => {
      state.connecting = false;
      state.connected = false;
      clearTimeout(state.reconnectTimer);
      if (P2P_MODE) {
        if (state.p2pStatus !== "disconnected" && state.p2pStatus !== "expired") {
          state.p2pStatus = "disconnected";
        }
        releaseWakeLock();
        renderConnection();
        return;
      }
      renderConnection();
      state.reconnectTimer = setTimeout(connect, 1600);
    };
    ws.onerror = () => {
      state.connecting = false;
    };
  }

  function send(type, payload = {}) {
    if (P2P_MODE && (state.p2pStatus === "reconnecting" || state.p2pStatus === "connecting")) {
      showToast(state.p2pStatus === "connecting" ? "正在恢复房间，请稍候…" : "连接中断，正在自动重连，请稍候…", "error");
      return false;
    }
    if (P2P_MODE && (state.p2pStatus === "disconnected" || state.p2pStatus === "expired")) {
      showToast("连接已断开，请刷新页面后重新进入。", "error");
      return false;
    }
    if (!state.ws || state.ws.readyState !== 1) {
      showToast("连接已断开，正在重连…", "error");
      connect();
      return false;
    }
    state.ws.send(JSON.stringify({ type, ...payload }));
    return true;
  }

  function handleP2PStatus(info) {
    if (!P2P_MODE || !info) return;
    const status = info.state;
    if (status === "reconnecting") {
      const firstNotice = state.p2pStatus !== "reconnecting";
      state.p2pStatus = "reconnecting";
      state.p2pAttempt = info.attempt || state.p2pAttempt;
      state.p2pMessage = info.message || "连接中断，正在自动重连…";
      // The signaling transport itself is still alive during a data-channel
      // recovery; keeping connected=true stops the old WebSocket logic from
      // trying to create a second transport.
      state.connected = true;
      state.connecting = false;
      if (firstNotice) showToast("连接中断，正在自动重连…", "error");
      if (state.room && state.room.phase === "lobby") renderLobby();
      renderConnection();
      return;
    }
    if (status === "connecting") {
      state.p2pStatus = "connecting";
      state.p2pMessage = info.message || "";
      state.connected = false;
      state.connecting = true;
      renderConnection();
      return;
    }
    if (status === "connected") {
      const recovered = info.resume || info.attempt;
      state.p2pStatus = "";
      state.p2pAttempt = 0;
      state.p2pMessage = "";
      state.connected = true;
      state.connecting = false;
      renderConnection();
      if (recovered) showToast(info.message || "已重新连接房间。", "gold");
      requestWakeLock();
      if (state.room && state.room.phase === "lobby") renderLobby();
      return;
    }
    if (status === "disconnected") {
      state.p2pStatus = "disconnected";
      state.p2pAttempt = 0;
      state.p2pMessage = info.message || "";
      state.connected = false;
      state.connecting = false;
      releaseWakeLock();
      renderConnection();
      return;
    }
    if (status === "expired") {
      // The transport will close and the server's error message will reset
      // the screen; only show the correct badge in the meantime.
      state.p2pStatus = "expired";
      state.p2pAttempt = 0;
      state.p2pMessage = info.message || "";
      renderConnection();
    }
  }

  async function requestWakeLock() {
    if (!P2P_MODE || !state.connected || document.visibilityState !== "visible") return;
    if (!state.ws || state.ws.mode !== "host") return;
    if (!navigator.wakeLock || typeof navigator.wakeLock.request !== "function") return;
    if (state.wakeLock && !state.wakeLock.released) return;
    try {
      const sentinel = await navigator.wakeLock.request("screen");
      if (!state.connected || !state.ws || state.ws.mode !== "host") {
        try { sentinel.release(); } catch (e) { /* ignore */ }
        return;
      }
      state.wakeLock = sentinel;
      sentinel.addEventListener("release", () => {
        if (state.wakeLock === sentinel) state.wakeLock = null;
      });
    } catch (e) {
      // Browsers may refuse without a user gesture or when battery saver is on.
    }
  }

  function releaseWakeLock() {
    const sentinel = state.wakeLock;
    state.wakeLock = null;
    if (!sentinel) return;
    try {
      const done = sentinel.release();
      if (done && done.catch) done.catch(() => {});
    } catch (e) { /* ignore */ }
  }

  function updateP2PNotice() {
    if (!P2P_MODE) return;
    let notice = document.getElementById("p2pNotice");
    if (!notice) {
      notice = document.createElement("div");
      notice.id = "p2pNotice";
      notice.setAttribute("role", "status");
      notice.setAttribute("aria-live", "polite");
      document.body.appendChild(notice);
    }
    const status = state.p2pStatus;
    let text = "";
    let tone = "";
    if (status === "reconnecting") {
      text = state.p2pAttempt > 1 ? `连接中断 · 正在第 ${state.p2pAttempt} 次自动重连…` : "连接中断 · 正在自动重连…";
      tone = "is-warn";
    } else if (status === "connecting") {
      text = "正在恢复房间，请稍候…";
      tone = "is-warn";
    } else if (status === "disconnected" || status === "expired") {
      text = "连接已断开 · 请刷新页面后重新进入";
      tone = "is-bad";
    }
    notice.textContent = text;
    notice.className = "p2p-notice" + (text ? " " + tone : " hidden");
  }

  function handleServerMessage(msg) {
    if (!msg || !msg.type) return;
    if (msg.type === "hello") {
      if (state.token) send("session:resume", { token: state.token });
      return;
    }
    if (msg.type === "session") {
      state.token = msg.token;
      localStorage.setItem(SESSION_KEY, msg.token);
      if (msg.roomCode) {
        state.partyRoom = msg.roomCode;
        localStorage.setItem(PARTY_ROOM_KEY, msg.roomCode);
      }
      return;
    }
    if (msg.type === "snapshot") {
      state.room = msg.room;
      state.you = msg.you;
      state.game = msg.game;
      state.st = msg.st;
      state.prompt = msg.prompt;
      state.chat = msg.chat || [];
      // 由服务端 prompt 自动打开的弹窗，在 prompt 消失/变化时自动关闭。
      if (state.modal?.auto && state.modal.key !== promptKey(state.prompt)) {
        state.modal = null;
        els.modalRoot.innerHTML = "";
        document.body.classList.remove("modal-open");
      }
      render();
      syncVoicePeers();
      if (state.modal?.key === "voice") refreshVoiceModal();
      maybeOpenPrompt();
      return;
    }
    if (msg.type === "rtc:signal") {
      handleRtcSignal(msg.from, msg.data).catch((e) => console.warn("rtc", e));
      return;
    }
    if (msg.type === "schedule:update") {
      state.schedule = Array.isArray(msg.slots) ? msg.slots : [];
      if (state.modal?.key === "schedule") renderScheduleList();
      return;
    }
    if (msg.type === "error") {
      showToast(msg.message || "操作失败。", "error");
      const messageText = String(msg.message || "");
      if (messageText.includes("会话已失效") || messageText.includes("自动重连失败")) {
        if (state.voice.joined) leaveVoice();
        state.token = null;
        localStorage.removeItem(SESSION_KEY);
        if (PARTY_MODE) {
          state.partyRoom = null;
          localStorage.removeItem(PARTY_ROOM_KEY);
          try { state.ws?.close(); } catch (e) { /* ignore */ }
        }
        if (P2P_MODE) {
          // An invalid/expired seat or a failed reconnect cannot continue on
          // this transport; return home so the user can refresh and retry.
          state.connecting = false;
          state.connected = false;
          if (state.p2pStatus !== "disconnected") state.p2pStatus = "expired";
          state.p2pAttempt = 0;
          state.p2pMessage = messageText;
          releaseWakeLock();
          localStorage.removeItem("botc_p2p_room");
          localStorage.removeItem("botc_p2p_host");
          clearTimeout(state.reconnectTimer);
        }
        state.room = null;
        state.you = null;
        state.game = null;
        state.st = null;
        state.prompt = null;
        state.homeStep = "cover";
        if (P2P_MODE) renderConnection();
        render();
      }
      return;
    }
    if (msg.type === "pong") return;
  }

  /* ============================================================
     Rendering shell
     ============================================================ */

  function render() {
    renderConnection();
    renderVoiceButton();
    if (!state.room) {
      const step = state.homeStep || "cover";
      document.body.dataset.view = step === "cover" ? "cover" : "home";
      els.coverScreen.classList.toggle("hidden", step !== "cover");
      els.homeScreen.classList.toggle("hidden", step === "cover");
      els.lobbyScreen.classList.add("hidden");
      els.gameScreen.classList.add("hidden");
      els.phasePill.textContent = state.connected ? "联机大厅" : "连接中";
      els.phasePill.className = "phase-pill";
      els.copyBtn.disabled = true;
      els.leaveBtn.disabled = true;
      renderHome();
      return;
    }

    if (state.room.phase === "lobby") {
      document.body.dataset.view = "lobby";
      els.coverScreen.classList.add("hidden");
      els.homeScreen.classList.add("hidden");
      els.lobbyScreen.classList.remove("hidden");
      els.gameScreen.classList.add("hidden");
      renderLobby();
      return;
    }

    els.homeScreen.classList.add("hidden");
    els.coverScreen.classList.add("hidden");
    document.body.dataset.view = "game";
    els.lobbyScreen.classList.add("hidden");
    els.gameScreen.classList.remove("hidden");
    renderGame();
  }

  function renderConnection() {
    if (!els.connBadge) return;
    const p2pWarn = P2P_MODE && ["reconnecting", "connecting"].includes(state.p2pStatus);
    const p2pBad = P2P_MODE && ["disconnected", "expired"].includes(state.p2pStatus);
    els.connBadge.classList.toggle("is-online", state.connected && !p2pWarn && !p2pBad);
    els.connBadge.classList.toggle("is-offline", (!state.connected || p2pWarn || p2pBad) && !state.connecting);
    els.connBadge.classList.toggle("is-reconnecting", p2pWarn);
    let label = state.connected ? "已连接" : state.connecting ? "连接中" : "重连中";
    if (P2P_MODE) {
      const transportMode = state.ws && state.ws.mode;
      if (state.p2pStatus === "reconnecting") label = state.p2pAttempt ? `重连中 ${state.p2pAttempt}` : "重连中…";
      else if (state.p2pStatus === "connecting") label = "恢复房间…";
      else if (p2pBad) label = "已断开";
      else if (state.connected && transportMode === "host") label = "已连接 · 主机";
    }
    els.connBadge.textContent = label;
    const available = state.connected && !p2pWarn && !p2pBad && !state.connecting;
    els.createRoomBtn.disabled = !available;
    els.joinRoomBtn.disabled = !available;
    els.connBadge.title = P2P_MODE && state.ws && state.ws.mode === "host"
      ? "说书人设备正在托管本局；请保持页面在前台并连接电源"
      : "";
    updateP2PNotice();
  }

  function renderVoiceButton() {
    if (!els.voiceBtn) return;
    const members = state.room?.members || [];
    const count = members.filter((m) => m.voice && m.connected).length;
    els.voiceBtn.textContent = count ? `语音 ${count}` : "语音";
    els.voiceBtn.classList.toggle("is-active", !!state.voice.joined);
    els.voiceBtn.title = state.voice.joined ? "你已加入语音" : "打开语音房";
  }

  function openVoiceRoom() {
    if (!state.room) return showToast("先加入一个房间，再开语音。", "gold");
    openModal({
      key: "voice",
      title: "语音房",
      subtitle: "房间成员互连 · 麦克风权限由浏览器询问",
      size: "is-narrow",
      dismissible: true,
      body: voiceModalBody(),
      footer: `<button class="btn btn-ghost" type="button" data-action="close">关闭</button>`,
      handlers: {
        "voice-join": () => joinVoice(),
        "voice-leave": () => leaveVoice(),
        "voice-mute": () => toggleVoiceMute()
      }
    });
  }

  function voiceModalBody() {
    const you = state.you || {};
    if (!state.voice.joined) {
      return `
        <div class="rules-block">
          <h3>加入语音</h3>
          <p>加入后会请求麦克风权限。只有加入语音的成员会互相连接，未加入的玩家听不到。</p>
        </div>
        <div class="voice-actions">
          <button class="btn btn-primary" type="button" data-action="voice-join">加入语音</button>
        </div>
        <p class="voice-note">浏览器要求：localhost 或 HTTPS 才能使用麦克风。手机通过局域网 HTTP 打开时，语音可能不可用；正式上线需要 HTTPS。</p>
        <div class="voice-list">${voiceMemberRows()}</div>
      `;
    }
    return `
      <div class="voice-actions">
        <button class="btn btn-ghost" type="button" data-action="voice-mute">${state.voice.muted ? "取消静音" : "静音"}</button>
        <button class="btn btn-danger" type="button" data-action="voice-leave">离开语音</button>
      </div>
      <p class="voice-note">你已加入语音。${you.isSt ? "说书人" : "玩家"}之间是 WebRTC 点对点连接；网络复杂时可能需要 TURN 服务器。</p>
      <div class="voice-list">${voiceMemberRows()}</div>
    `;
  }

  function voiceMemberRows() {
    const members = state.room?.members || [];
    if (!members.length) return `<div class="log-empty">暂无成员。</div>`;
    return members.map((m) => {
      const speaking = !!state.voice.speaking[m.id];
      const tags = [];
      if (m.id === state.you?.id) tags.push("你");
      if (m.isSt) tags.push("ST");
      if (!m.connected) tags.push("掉线");
      if (!m.voice) tags.push("未加入语音");
      else if (m.muted) tags.push("静音");
      else if (speaking) tags.push("说话中");
      return `
        <div class="voice-member ${speaking ? "is-speaking" : ""} ${m.muted ? "is-muted" : ""}">
          <span class="voice-dot"></span>
          <span class="voice-name">${esc(m.name)}</span>
          <span class="voice-tag">${tags.join(" · ")}</span>
        </div>
      `;
    }).join("");
  }

  function refreshVoiceModal() {
    if (state.modal?.key !== "voice") return;
    setModalBody(voiceModalBody());
    renderVoiceButton();
  }

  async function joinVoice() {
    if (!state.room) return showToast("先加入房间。", "gold");
    if (state.voice.joined) return;
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      showToast("语音需要 localhost 或 HTTPS。手机用局域网 HTTP 打开时无法获取麦克风。", "error");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
      });
      state.voice.localStream = stream;
      state.voice.joined = true;
      state.voice.muted = false;
      state.voice.audioContext = new (window.AudioContext || window.webkitAudioContext)();
      if (state.voice.audioContext.state === "suspended") await state.voice.audioContext.resume();
      setupAnalyser(stream, state.you.id);
      startVoiceLoop();
      send("voice:state", { joined: true, muted: false });
      syncVoicePeers();
      refreshVoiceModal();
      renderVoiceButton();
      showToast("已加入语音。", "gold");
    } catch (e) {
      console.warn("mic", e);
      showToast("无法打开麦克风：请检查浏览器权限。", "error");
    }
  }

  function leaveVoice() {
    state.voice.joined = false;
    state.voice.muted = false;
    if (state.voice.timer) {
      clearInterval(state.voice.timer);
      state.voice.timer = null;
    }
    for (const id of [...state.voice.peers.keys()]) closeVoicePeer(id);
    if (state.voice.localStream) {
      state.voice.localStream.getTracks().forEach((t) => t.stop());
      state.voice.localStream = null;
    }
    state.voice.analysers.clear();
    state.voice.speaking = {};
    if (state.voice.audioContext) {
      state.voice.audioContext.close().catch(() => {});
      state.voice.audioContext = null;
    }
    send("voice:state", { joined: false, muted: false });
    refreshVoiceModal();
    renderVoiceButton();
    showToast("已离开语音。", "gold");
  }

  function toggleVoiceMute() {
    if (!state.voice.joined || !state.voice.localStream) return;
    state.voice.muted = !state.voice.muted;
    state.voice.localStream.getAudioTracks().forEach((t) => { t.enabled = !state.voice.muted; });
    send("voice:state", { joined: true, muted: state.voice.muted });
    refreshVoiceModal();
    renderVoiceButton();
  }

  function setupAnalyser(stream, id) {
    if (!state.voice.audioContext) return;
    try {
      const source = state.voice.audioContext.createMediaStreamSource(stream);
      const analyser = state.voice.audioContext.createAnalyser();
      analyser.fftSize = 512;
      source.connect(analyser);
      state.voice.analysers.set(id, analyser);
    } catch (e) {
      console.warn("analyser", e);
    }
  }

  function startVoiceLoop() {
    if (state.voice.timer) clearInterval(state.voice.timer);
    state.voice.timer = setInterval(() => {
      let changed = false;
      for (const [id, analyser] of state.voice.analysers) {
        const data = new Uint8Array(analyser.frequencyBinCount);
        analyser.getByteFrequencyData(data);
        const avg = data.reduce((a, b) => a + b, 0) / data.length;
        const speaking = avg > 18;
        if (!!state.voice.speaking[id] !== speaking) {
          state.voice.speaking[id] = speaking;
          changed = true;
        }
      }
      if (changed && state.modal?.key === "voice") refreshVoiceModal();
    }, 260);
  }

  function createVoicePeer(member) {
    if (!state.voice.joined || !state.voice.localStream) return null;
    const pc = new RTCPeerConnection(RTC_ICE);
    const entry = { pc, member, audio: null };
    state.voice.localStream.getTracks().forEach((track) => pc.addTrack(track, state.voice.localStream));
    pc.onicecandidate = (e) => {
      if (e.candidate) send("rtc:signal", { to: member.id, data: { candidate: e.candidate } });
    };
    pc.ontrack = (e) => {
      const stream = e.streams[0];
      let audio = document.getElementById(`voice-audio-${member.id}`);
      if (!audio) {
        audio = document.createElement("audio");
        audio.id = `voice-audio-${member.id}`;
        audio.autoplay = true;
        audio.playsInline = true;
        els.voiceAudio.appendChild(audio);
      }
      audio.srcObject = stream;
      audio.play().catch(() => {});
      entry.audio = audio;
      setupAnalyser(stream, member.id);
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "failed") {
        closeVoicePeer(member.id);
        setTimeout(() => syncVoicePeers(), 1200);
      }
    };
    state.voice.peers.set(member.id, entry);
    return entry;
  }

  async function sendVoiceOffer(entry) {
    try {
      const offer = await entry.pc.createOffer();
      await entry.pc.setLocalDescription(offer);
      send("rtc:signal", { to: entry.member.id, data: { sdp: entry.pc.localDescription } });
    } catch (e) {
      console.warn("offer", e);
    }
  }

  function closeVoicePeer(id) {
    const entry = state.voice.peers.get(id);
    if (!entry) return;
    try { entry.pc.close(); } catch (e) { /* ignore */ }
    if (entry.audio) entry.audio.remove();
    state.voice.analysers.delete(id);
    delete state.voice.speaking[id];
    state.voice.peers.delete(id);
  }

  function syncVoicePeers() {
    if (!state.voice.joined || !state.room || !state.you) {
      for (const id of [...state.voice.peers.keys()]) closeVoicePeer(id);
      return;
    }
    const active = new Set();
    for (const m of state.room.members || []) {
      if (m.id === state.you.id || !m.connected || !m.voice) continue;
      active.add(m.id);
      if (!state.voice.peers.has(m.id)) {
        const entry = createVoicePeer(m);
        if (entry && state.you.id < m.id) sendVoiceOffer(entry);
      }
    }
    for (const id of [...state.voice.peers.keys()]) {
      if (!active.has(id)) closeVoicePeer(id);
    }
  }

  async function handleRtcSignal(from, data) {
    if (!state.voice.joined || !state.room) return;
    const member = (state.room.members || []).find((m) => m.id === from);
    if (!member) return;
    let entry = state.voice.peers.get(from);
    if (!entry) entry = createVoicePeer(member);
    if (!entry) return;
    const pc = entry.pc;
    try {
      if (data.sdp) {
        await pc.setRemoteDescription(data.sdp);
        if (data.sdp.type === "offer") {
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          send("rtc:signal", { to: from, data: { sdp: pc.localDescription } });
        }
      } else if (data.candidate) {
        await pc.addIceCandidate(data.candidate);
      }
    } catch (e) {
      console.warn("rtc signal", e);
    }
  }

  function openSchedule() {
    sendSchedule("schedule:list", {});
    openModal({
      key: "schedule",
      title: "说书人排班",
      subtitle: "发布可接单时间，玩家可以提前报名",
      size: "is-wide",
      dismissible: true,
      body: scheduleBody(),
      footer: `<button class="btn btn-ghost" type="button" data-action="close">关闭</button>`,
      handlers: {
        "schedule-create": () => createScheduleSlot()
      }
    });
  }

  function scheduleBody() {
    const defaultName = state.you?.name || localStorage.getItem(NAME_KEY) || "";
    const d = new Date();
    d.setDate(d.getDate() + 1);
    const defaultDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    return `
      <div class="schedule-form">
        <div><div class="field-label">说书人称呼</div><input class="name-input" id="slotStName" maxlength="16" value="${esc(defaultName)}" placeholder="说书人" /></div>
        <div><div class="field-label">日期</div><input class="name-input" id="slotDate" type="date" value="${defaultDate}" /></div>
        <div><div class="field-label">开始时间</div><input class="name-input" id="slotTime" type="time" value="20:00" /></div>
        <div><div class="field-label">时长（分钟）</div><input class="name-input" id="slotDuration" type="number" min="30" max="240" step="15" value="120" /></div>
        <div><div class="field-label">人数上限</div><input class="name-input" id="slotSeats" type="number" min="5" max="12" value="8" /></div>
        <div class="full"><div class="field-label">备注</div><input class="name-input" id="slotNote" maxlength="200" placeholder="例如：暗流涌动，新手友好，需要语音" /></div>
        <div class="full"><button class="btn btn-primary" type="button" data-action="schedule-create">发布可接单时间</button></div>
      </div>
      <div class="panel-title"><h3>待接单时段</h3><span class="tiny" id="scheduleCount">${state.schedule.length} 个时段</span></div>
      <div class="schedule-list" id="scheduleList">${scheduleListHtml()}</div>
    `;
  }

  function scheduleListHtml() {
    if (!state.schedule.length) {
      return `<div class="schedule-empty">还没有排班。说书人可以在上面发布一个时间。</div>`;
    }
    return state.schedule.map((slot) => {
      const booked = slot.bookings.some((b) => b.clientId === state.clientId);
      const full = slot.bookings.length >= slot.seats;
      const mine = slot.creatorId === state.clientId;
      return `
        <div class="schedule-card ${mine ? "is-mine" : ""}">
          <div class="schedule-top">
            <div><span class="schedule-time">${esc(slot.date)} ${esc(slot.time)}</span> <span class="schedule-st">${esc(slot.stName)}</span></div>
            <span class="muted" style="font-size:10px;">${slot.bookings.length}/${slot.seats} 人</span>
          </div>
          <div class="schedule-meta">${slot.duration} 分钟 · ${slot.bookings.length >= slot.seats ? "已满" : `还可报名 ${slot.seats - slot.bookings.length} 人`}${mine ? " · 你发布的" : ""}</div>
          ${slot.note ? `<div class="schedule-note">${esc(slot.note)}</div>` : ""}
          <div class="schedule-bookings">
            ${slot.bookings.length ? slot.bookings.map((b) => `<span class="team-pill">${esc(b.name)}</span>`).join("") : `<span class="muted" style="font-size:9.5px;">暂无报名</span>`}
          </div>
          <div class="schedule-actions">
            ${mine ? "" : booked
              ? `<button class="btn btn-ghost" type="button" data-schedule-action="cancel" data-slot-id="${slot.id}">取消报名</button>`
              : `<button class="btn btn-primary" type="button" data-schedule-action="book" data-slot-id="${slot.id}" ${full ? "disabled" : ""}>${full ? "已满" : "报名"}</button>`}
            ${mine ? `<button class="btn btn-danger" type="button" data-schedule-action="delete" data-slot-id="${slot.id}">删除排班</button>` : ""}
          </div>
        </div>
      `;
    }).join("");
  }

  function renderScheduleList() {
    const list = document.getElementById("scheduleList");
    if (list) list.innerHTML = scheduleListHtml();
    const count = document.getElementById("scheduleCount");
    if (count) count.textContent = `${state.schedule.length} 个时段`;
  }

  function createScheduleSlot() {
    const stName = document.getElementById("slotStName")?.value.trim() || "";
    const date = document.getElementById("slotDate")?.value || "";
    const time = document.getElementById("slotTime")?.value || "";
    const duration = Number(document.getElementById("slotDuration")?.value || 120);
    const seats = Number(document.getElementById("slotSeats")?.value || 8);
    const note = document.getElementById("slotNote")?.value.trim() || "";
    if (!stName) return showToast("请填写说书人称呼。", "error");
    if (!date || !time) return showToast("请选择日期和时间。", "error");
    sendSchedule("schedule:create", {
      stName,
      date,
      time,
      duration,
      seats,
      note,
      clientId: state.clientId
    });
    showToast("排班已发布。", "gold");
  }

  function handleScheduleAction(action, slotId) {
    if (!slotId) return;
    if (action === "book") {
      sendSchedule("schedule:book", {
        slotId,
        clientId: state.clientId,
        name: state.you?.name || localStorage.getItem(NAME_KEY) || "玩家"
      });
      showToast("已报名。", "gold");
    }
    if (action === "cancel") {
      sendSchedule("schedule:cancel", { slotId, clientId: state.clientId });
      showToast("已取消报名。", "gold");
    }
    if (action === "delete") {
      sendSchedule("schedule:delete", { slotId, clientId: state.clientId });
      showToast("已删除排班。", "gold");
    }
  }

  function phaseText() {
    if (!state.room) return "联机大厅";
    const g = state.game;
    if (state.room.phase === "lobby") return "房间大厅";
    if (state.room.phase === "reveal") return "发牌阶段";
    if (state.room.phase === "ended") return "游戏结束";
    if (state.room.phase === "night") return `第 ${g?.night || 0} 夜`;
    return `第 ${g?.day || 0} 天`;
  }

  function renderHome() {
    const step = state.homeStep || "cover";
    els.roleSelect.classList.toggle("hidden", step !== "choose");
    els.stFormCard.classList.toggle("hidden", step !== "st");
    els.playerFormCard.classList.toggle("hidden", step !== "player");
    const code = state.roomFromUrl.toUpperCase();
    if (code && !els.joinCode.value) els.joinCode.value = code;
  }

  function setHomeStep(step) {
    if (!["cover", "choose", "st", "player"].includes(step)) return;
    state.homeStep = step;
    if (!state.room) render();
  }

  async function initMobileCard() {
    if (!els.mobileUrl) return;
    let url = `${location.origin}${location.pathname}`;
    const host = location.hostname;
    if (PARTY_MODE || P2P_MODE) {
      url = `${location.origin}${location.pathname}`;
      if (els.qrImage?.parentElement) els.qrImage.parentElement.classList.add("hidden");
      const copy = document.getElementById("mobileCopy");
      if (copy) copy.textContent = P2P_MODE
        ? "静态 P2P 版：把链接发到手机；说书人手机当主机，玩家输入房间码加入。"
        : "把链接发到手机，或直接在手机浏览器打开。可以“添加到主屏幕”，像 App 一样进入。";
    } else if (host === "localhost" || host === "127.0.0.1" || host === "::1") {
      try {
        const resp = await fetch("/api/network", { cache: "no-store" });
        const data = await resp.json();
        if (data.httpsUrl || data.httpUrl) url = data.httpsUrl || data.httpUrl;
      } catch (e) {
        /* keep localhost */
      }
    }
    state.mobileUrl = url;
    els.mobileUrl.textContent = url;
    if (els.qrImage && !PARTY_MODE && !P2P_MODE) els.qrImage.src = `/qr?url=${encodeURIComponent(url)}`;
    if (els.copyMobileBtn) {
      els.copyMobileBtn.addEventListener("click", () => {
        copyText(url, "手机打开链接已复制。");
      });
    }
    if (els.installBtn) {
      els.installBtn.addEventListener("click", async () => {
        if (!state.installPrompt) return showToast("请用浏览器菜单“添加到主屏幕”。", "gold");
        state.installPrompt.prompt();
        await state.installPrompt.userChoice.catch(() => {});
        state.installPrompt = null;
        els.installBtn.classList.add("hidden");
      });
    }
    window.addEventListener("beforeinstallprompt", (e) => {
      e.preventDefault();
      state.installPrompt = e;
      if (els.installBtn) els.installBtn.classList.remove("hidden");
    });
    window.addEventListener("appinstalled", () => {
      if (els.installBtn) els.installBtn.classList.add("hidden");
    });
    if (els.mobileHint) {
      if (url.startsWith("https://") && location.protocol !== "https:") {
        els.mobileHint.textContent = "手机请用 HTTPS 地址；首次打开若提示证书，选择“高级 → 继续访问”。之后可用麦克风；iPhone 可分享→添加到主屏幕。";
      } else if (!window.isSecureContext) {
        els.mobileHint.textContent = "当前是 HTTP 局域网地址；安装到桌面和语音需要 localhost 或 HTTPS。";
      } else if (/iPad|iPhone|iPod/.test(navigator.userAgent)) {
        els.mobileHint.textContent = "iPhone：Safari 分享按钮 → “添加到主屏幕”。";
      } else {
        els.mobileHint.textContent = "微信内打开时，建议点右上角“…”→“在浏览器打开”。";
      }
    }
  }

  function copyText(text, successMessage) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text)
        .then(() => showToast(successMessage, "gold"))
        .catch(() => window.prompt("复制链接：", text));
    } else {
      window.prompt("复制链接：", text);
    }
  }

  async function registerServiceWorker() {
    if (!("serviceWorker" in navigator)) return;
    if (P2P_MODE) return;
    if (location.protocol !== "https:" && !["localhost", "127.0.0.1"].includes(location.hostname)) return;
    try {
      await navigator.serviceWorker.register("/sw.js");
    } catch (e) {
      console.warn("sw", e);
    }
  }

  /* ============================================================
     Lobby
     ============================================================ */

  function renderLobby() {
    const room = state.room;
    const you = state.you || {};
    els.phasePill.textContent = "房间大厅";
    els.phasePill.className = "phase-pill is-day";
    els.copyBtn.disabled = false;
    els.leaveBtn.disabled = false;
    els.lobbyCode.textContent = room.code;
    els.lobbyRoleLabel.textContent = you.isSt ? "你是说书人" : "你是玩家";
    els.lobbyCount.textContent = `${room.playerCount} / ${room.maxPlayers}`;
    els.startGameBtn.classList.toggle("hidden", !you.isSt);
    els.readyBtn.classList.toggle("hidden", !!you.isSt);
    els.startGameBtn.disabled = !room.canStart;
    els.startGameBtn.textContent = room.canStart ? "开始游戏" : "等待玩家准备";
    els.readyBtn.textContent = you.ready ? "取消准备" : "准备";
    els.readyBtn.classList.toggle("btn-primary", !you.ready);
    els.readyBtn.classList.toggle("btn-ghost", !!you.ready);

    const rows = [];
    rows.push(`
      <div class="player-row">
        <span class="player-seat">ST</span>
        <span class="player-name">${esc(room.stName)}${you.isSt ? "（你）" : ""}</span>
        <span class="player-tag is-st">说书人</span>
        <span class="player-tag ${room.stConnected ? "" : "is-offline"}">${room.stConnected ? "在线" : "掉线"}</span>
      </div>
    `);
    for (const p of room.players) {
      const tags = [];
      if (p.id === you.id) tags.push(`<span class="player-tag is-st">你</span>`);
      tags.push(`<span class="player-tag ${p.ready ? "is-ready" : ""}">${p.ready ? "已准备" : "未准备"}</span>`);
      if (!p.connected) tags.push(`<span class="player-tag is-offline">掉线</span>`);
      rows.push(`
        <div class="player-row">
          <span class="player-seat">${p.seat + 1}</span>
          <span class="player-name">${esc(p.name)}</span>
          ${tags.join("")}
        </div>
      `);
    }
    els.lobbyPlayerList.innerHTML = rows.join("");
    const missing = Math.max(0, room.minPlayers - room.playerCount);
    let hint = you.isSt
      ? (missing > 0
          ? `还差 ${missing} 名玩家。`
          : room.canStart
            ? "所有人已准备，可以开始。"
            : "等待所有玩家准备并在线。")
      : (you.ready ? "已准备，等待说书人开始。" : "点“准备”告诉说书人可以开始。");
    if (P2P_MODE) {
      hint += you.isSt
        ? " 说书人设备托管本局：请保持页面在前台并接上电源。"
        : " 掉线后会自动重连，请尽量不要关闭页面。";
    }
    els.lobbyHint.textContent = hint;
    renderChats();
  }

  /* ============================================================
     Game
     ============================================================ */

  function roleOfPublicPlayer(p) {
    if (state.room.phase === "ended" && p.roleId) return p.roleId;
    if (state.you?.isSt && state.st?.grimoire) {
      const e = state.st.grimoire.find((x) => x.playerId === p.id || x.id === p.engineId);
      if (e) return e.roleId;
    }
    if (p.id === state.you?.id && state.you?.roleId) return state.you.roleId;
    return null;
  }

  function renderGame() {
    const room = state.room;
    const game = state.game;
    const you = state.you || {};
    els.phasePill.textContent = phaseText();
    const cls = room.phase === "night" ? "is-night" : room.phase === "day" ? "is-day" : room.phase === "ended" ? "is-ended" : "";
    els.phasePill.className = `phase-pill ${cls}`;
    els.gameScreen.dataset.phase = room.phase;
    els.copyBtn.disabled = false;
    els.leaveBtn.disabled = false;

    els.boardKicker.textContent = phaseText();
    els.boardTitle.textContent =
      room.phase === "reveal" ? "身份分发" :
      room.phase === "night" ? "夜幕降临" :
      room.phase === "day" ? "小镇议事" : "终局揭晓";
    els.boardAlive.textContent = `${game?.aliveCount ?? 0} 存活`;
    els.boardPhase.textContent = room.phase === "night" ? "夜晚" : room.phase === "day" ? "白天" : room.phase === "ended" ? "结束" : "发牌";

    renderBoard();
    renderSelfPanel();
    renderActionPanel();
    renderStPanel();
    renderChats();
  }

  function renderBoard() {
    const room = state.room;
    const players = room.players || [];
    const n = players.length || 1;
    const viewerIsSt = !!state.you?.isSt;
    els.gameScreen.dataset.viewer = viewerIsSt ? "storyteller" : "player";
    els.onlineBoard.dataset.phase = room.phase;
    els.onlineBoard.dataset.viewer = viewerIsSt ? "storyteller" : "player";
    els.onlineBoard.innerHTML = `<div class="town-aura" aria-hidden="true"></div><div class="town-ring" aria-hidden="true"></div><div class="town-center" id="onlineCenter"></div>`;
    const center = els.onlineBoard.querySelector("#onlineCenter");
    const radius = n <= 6 ? 34 : n <= 9 ? 37 : 39;
    const showRoleAll = !!state.you?.isSt || room.phase === "ended";

    players.forEach((p, i) => {
      const angle = -Math.PI / 2 + (2 * Math.PI * i) / n;
      const x = 50 + radius * Math.cos(angle);
      const y = 50 + radius * Math.sin(angle);
      const rid = roleOfPublicPlayer(p);
      const role = rid ? ROLES[rid] : null;
      const color = rid ? roleColor(rid) : "#3d4354";
      const me = p.id === state.you?.id;
      const showGlyph = !!role && (showRoleAll || me);
      const token = document.createElement("div");
      token.className = `player-token ${p.alive ? "" : "is-dead"}${me ? " is-me" : ""}${showGlyph ? " has-role-glyph" : ""}`;
      token.dataset.seat = p.seat + 1;
      token.dataset.alive = p.alive ? "true" : "false";
      token.style.left = `${x}%`;
      token.style.top = `${y}%`;
      token.style.setProperty("--role-color", color);
      const roleText = showRoleAll && role
        ? esc(role.name)
        : me && role
          ? esc(role.name)
          : p.alive ? "" : "已死亡";
      const chips = [];
      if (me) chips.push(`<span class="token-chip is-gold">你</span>`);
      if (!p.alive) chips.push(`<span class="token-chip is-danger">死亡</span>`);
      if (!p.alive && p.ghostVote) chips.push(`<span class="token-chip is-gold">幽灵票</span>`);
      if (!p.connected) chips.push(`<span class="token-chip is-danger">掉线</span>`);
      token.innerHTML = `
        <span class="token-avatar">
          ${showGlyph ? `<span class="role-glyph">${roleIcon(rid, role.icon || "?")}</span><span class="token-seat-badge">${p.seat + 1}</span>` : `<span class="seat-number">${p.seat + 1}</span>`}
        </span>
        <span class="token-name">${esc(p.name)}</span>
        <span class="token-role">${roleText}</span>
        <span class="token-status">${chips.join("")}</span>
      `;
      els.onlineBoard.appendChild(token);
    });

    const alive = state.game?.aliveCount ?? players.filter((p) => p.alive).length;
    const dead = players.length - alive;
    const icon = room.phase === "night" ? "☾" : room.phase === "day" ? "☼" : room.phase === "ended" ? "✦" : "❖";
    const label = room.phase === "night" ? "NIGHT" : room.phase === "day" ? "DAY" : room.phase === "ended" ? "ENDED" : "REVEAL";
    const title = room.phase === "night" ? `第 ${state.game?.night || 0} 夜` : room.phase === "day" ? `第 ${state.game?.day || 0} 天` : room.phase === "ended" ? "终局" : "发牌";
    const sub = room.phase === "night"
      ? (state.you?.isSt ? "说书人正在推进夜晚" : state.prompt?.kind === "nightAction" ? "轮到你行动" : "闭眼等待")
      : room.phase === "day"
        ? `${alive} 人存活 · ${dead} 人死亡`
        : room.phase === "ended"
          ? (state.game?.winner === "good" ? "好人获胜" : "邪恶获胜")
          : `${room.roleConfirmedCount} / ${room.playerCount} 已确认`;
    center.innerHTML = `
      <div class="center-icon">${centerIconHtml(icon)}</div>
      <div class="center-label">${label}</div>
      <div class="center-title">${title}</div>
      <div class="center-sub">${sub}</div>
      <div class="center-action">${centerActionHtml()}</div>
    `;
  }

  function centerActionHtml() {
    if (!state.you) return "";
    if (state.you.isSt) return "";
    if (state.room.phase === "reveal") {
      return `<button class="btn btn-primary btn-sm" type="button" data-action="self-role">查看身份</button>`;
    }
    if (state.room.phase === "night" && !state.you.isSt) {
      if (state.prompt?.kind === "nightAction") return `<button class="btn btn-primary btn-sm" type="button" data-action="night-action">轮到你</button>`;
      if (state.prompt?.kind === "nightResult") return `<button class="btn btn-ghost btn-sm" type="button" data-action="night-result">查看信息</button>`;
      return `<span class="muted" style="font-size:10px;">等待</span>`;
    }
    if (state.room.phase === "day" && !state.you.isSt) {
      if (state.prompt?.kind === "vote") return `<button class="btn btn-primary btn-sm" type="button" data-action="vote">投票</button>`;
      if (state.game?.canNominate) return `<button class="btn btn-primary btn-sm" type="button" data-action="nominate">提名</button>`;
      return `<span class="muted" style="font-size:10px;">${state.game?.voteOpen ? "投票中" : state.game?.dayResolved ? "等待入夜" : "等待提名"}</span>`;
    }
    if (state.room.phase === "ended") return `<button class="btn btn-primary btn-sm" type="button" data-action="game-over">复盘</button>`;
    return "";
  }

  function renderSelfPanel() {
    const you = state.you || {};
    if (you.isSt) {
      els.selfPanel.classList.add("hidden");
      return;
    }
    els.selfPanel.classList.remove("hidden");
    if (!you.roleId) {
      els.selfPanel.innerHTML = `<div class="panel-title"><h3>你的身份</h3></div><p class="muted">等待发牌…</p>`;
      return;
    }
    const role = ROLES[you.roleId];
    const status = [];
    if (you.alive === false) status.push("已死亡");
    if (you.alive === false && you.ghostVote) status.push("幽灵票可用");
    if (state.room.phase === "reveal") status.push(you.roleConfirmed ? "已确认身份" : "待确认身份");
    els.selfPanel.innerHTML = `
      <div class="panel-title"><h3>你的身份</h3><span class="tiny">${teamLabel(you.team)}</span></div>
      <div class="role-badge" style="--role-color:${roleColor(you.roleId)}">
        <div class="rb-icon">${roleIcon(you.roleId, role.icon || "?")}</div>
        <div><div class="rb-name">${esc(role.name)}</div><div class="rb-type">${typeLabel(role.type)} · ${role.en}</div></div>
        <span class="rb-team ${you.team === "evil" ? "evil" : "good"}">${you.team === "evil" ? "邪恶" : "好人"}</span>
      </div>
      <p class="self-ability">${esc(role.ability || "")}</p>
      <div class="action-buttons" style="display:flex;flex-wrap:wrap;gap:5px;margin-top:8px;">
        ${state.room.phase !== "reveal" ? `<button class="btn btn-ghost btn-sm" type="button" data-action="self-role">查看身份卡</button>` : ""}
        ${status.length ? `<span class="muted" style="font-size:9.5px;align-self:center;">${esc(status.join(" · "))}</span>` : ""}
      </div>
    `;
  }

  function renderActionPanel() {
    const room = state.room;
    const game = state.game;
    const you = state.you || {};
    if (you.isSt) {
      els.actionPanel.classList.add("hidden");
      return;
    }
    els.actionPanel.classList.remove("hidden");

    let title = "等待";
    let copy = "";
    if (room.phase === "reveal") {
      title = you.roleConfirmed ? "身份已确认" : "查看你的身份";
      copy = you.roleConfirmed ? "等待说书人开始首夜。" : "确认身份后，说书人才能开始首夜。";
    } else if (room.phase === "night") {
      if (state.prompt?.kind === "nightAction") {
        title = "轮到你行动";
        copy = "点击圆桌中央的按钮选择目标或查看信息。";
      } else if (state.prompt?.kind === "nightResult") {
        title = "你获得了信息";
        copy = "点击圆桌中央的按钮查看；看完后等待说书人推进。";
      } else {
        title = "夜晚";
        copy = "闭眼等待。轮到你时，圆桌中央会出现行动按钮。";
      }
    } else if (room.phase === "day") {
      if (state.prompt?.kind === "vote") {
        title = "投票";
        copy = "点击圆桌中央的按钮，对当前提名投赞成、反对或弃权。";
      } else if (game?.voteOpen && game?.voted) {
        title = "已投票";
        copy = `等待其他玩家投票（${game.voteStatus?.votedCount || 0} / ${game.voteStatus?.voterCount || 0}）。`;
      } else if (game?.canNominate) {
        title = "提名";
        copy = "点击圆桌中央的按钮发起提名；每人每天一次。";
      } else if (game?.dayResolved) {
        title = "今天已结算";
        copy = "等待说书人进入夜晚。";
      } else if (game?.voteOpen) {
        title = "投票中";
        copy = "等待其他玩家投票。";
      } else {
        title = "白天";
        copy = "等待说书人开启提名。";
      }
    } else if (room.phase === "ended") {
      title = state.game?.winner === "good" ? "好人获胜" : "邪恶获胜";
      copy = state.game?.endReason || "游戏结束。";
    }

    els.actionPanel.innerHTML = `
      <div class="panel-title"><h3>当前行动</h3><span class="tiny">${you.alive === false ? "死亡" : "存活"}</span></div>
      <div class="action-card">
        <div class="action-title">${esc(title)}</div>
        <div class="action-copy">${esc(copy)}</div>
      </div>
    `;
  }

  function stActionCopy() {
    if (state.room.phase === "reveal") {
      return `${state.room.roleConfirmedCount} / ${state.room.playerCount} 已确认身份。全部确认后可开始首夜。`;
    }
    if (state.room.phase === "night") {
      const step = state.st?.currentStep;
      if (step) return `当前：${step.playerName} · ${step.roleName}。玩家设备上会出现行动提示。`;
      return "今夜没有需要唤醒的角色。";
    }
    if (state.room.phase === "day") {
      if (state.game?.voteOpen) return `投票进行中：${state.game.voteStatus?.votedCount || 0} / ${state.game.voteStatus?.voterCount || 0} 已投。`;
      if (state.game?.dayResolved) return "今天已结算，可进入夜晚。";
      return "开启提名后，玩家可在自己设备上提名。";
    }
    return "本局结束。";
  }

  function renderStPanel() {
    if (!state.you?.isSt) {
      els.stPanel.classList.add("hidden");
      return;
    }
    els.stPanel.classList.remove("hidden");
    const st = state.st;
    const room = state.room;
    const game = state.game;
    const step = st?.currentStep;
    const pending = st?.nightState?.pending;
    const logs = (st?.logs || []).slice(-8).reverse();

    let body = `
      <div class="panel-title"><h3>说书人台</h3><span class="tiny">仅你可见</span></div>
      <div class="st-console">
        <div class="st-line"><span class="k">阶段</span><span class="v">${phaseText()}</span></div>
        <div class="st-line"><span class="k">当前步骤</span><span class="v">${step ? `${esc(step.playerName)} · ${esc(step.roleName)}` : "无"}</span></div>
        <div class="st-line"><span class="k">夜晚状态</span><span class="v">${st?.nightState?.status || "—"}</span></div>
        <div class="st-line"><span class="k">待裁定</span><span class="v">${pending ? pending.type : "无"}</span></div>
        <div class="st-buttons">
          <button class="btn btn-ghost btn-sm" type="button" data-st-action="grimoire">查看魔典</button>
          ${room.phase === "reveal" ? `<button class="btn btn-primary btn-sm" type="button" data-st-action="start-first-night" ${room.allConfirmed ? "" : "disabled"}>开始首夜</button>` : ""}
          ${room.phase === "night" ? `<button class="btn btn-primary btn-sm" type="button" data-st-action="night-next" ${pending ? "disabled" : ""}>下一步</button><button class="btn btn-ghost btn-sm" type="button" data-st-action="night-skip" ${pending ? "disabled" : ""}>跳过当前</button>` : ""}
          ${room.phase === "day" ? `<button class="btn btn-primary btn-sm" type="button" data-st-action="open-nominations" ${game?.nominationsOpen || game?.dayResolved ? "disabled" : ""}>开启提名</button>` : ""}
          ${room.phase === "day" && game?.voteOpen ? `<button class="btn btn-danger btn-sm" type="button" data-st-action="close-vote">截止投票</button>` : ""}
          ${room.phase === "day" && !game?.voteOpen && game?.nominationsOpen && !game?.dayResolved ? `<button class="btn btn-primary btn-sm" type="button" data-st-action="end-nominations">结束提名</button>` : ""}
          ${room.phase === "day" && game?.dayResolved ? `<button class="btn btn-primary btn-sm" type="button" data-st-action="day-next">进入夜晚</button>` : ""}
          ${room.phase === "ended" ? `<button class="btn btn-primary btn-sm" type="button" data-st-action="restart">再来一局</button>` : ""}
        </div>
      </div>
      
    `;

    if (logs.length) {
      body += `<div class="st-note" style="margin-top:10px;color:var(--muted);">最近说书人日志</div><div class="log-list" style="max-height:150px;margin-top:4px;">`;
      body += logs.map((l) => `<div class="log-item is-st"><span class="log-badge">ST</span><span class="log-text">${esc(l.text)}</span></div>`).join("");
      body += `</div>`;
    }
    els.stPanel.innerHTML = body;
  }

  function renderActionBar() {
    const room = state.room;
    const you = state.you || {};
    let html = "";
    if (room.phase === "reveal") {
      html = `<button class="btn btn-primary" type="button" data-action="self-role">查看身份</button><span class="action-hint">身份只发到各自屏幕。</span>`;
    } else if (room.phase === "night") {
      if (you.isSt) {
        html = `<button class="btn btn-primary" type="button" data-st-action="night-next">下一步</button><span class="action-hint">${state.st?.currentStep ? `${esc(state.st.currentStep.playerName)} · ${esc(state.st.currentStep.roleName)}` : "今夜无事发生。"}</span>`;
      } else {
        html = `<span class="action-hint">${state.prompt?.kind === "nightAction" ? "轮到你行动，请打开行动面板。" : "闭眼等待；轮到你时行动面板会亮起。"}</span>`;
      }
    } else if (room.phase === "day") {
      if (you.isSt) {
        html = `<span class="action-hint">在右侧说书人台控制提名与投票。</span>`;
      } else if (state.prompt?.kind === "vote") {
        html = `<button class="btn btn-primary" type="button" data-action="vote">投票</button><span class="action-hint">${esc(state.prompt.nomination?.nominatorName || "")} 提名 ${esc(state.prompt.nomination?.nomineeName || "")}</span>`;
      } else if (state.game?.canNominate) {
        html = `<button class="btn btn-primary" type="button" data-action="nominate">提名</button><span class="action-hint">每人每天一次提名。</span>`;
      } else {
        html = `<span class="action-hint">${state.game?.voteOpen ? "投票中…" : state.game?.dayResolved ? "等待说书人进入夜晚。" : "等待说书人开启提名。"}</span>`;
      }
    } else if (room.phase === "ended") {
      html = `<button class="btn btn-primary" type="button" data-action="game-over">查看复盘</button><span class="action-hint">${state.game?.winner === "good" ? "好人获胜" : "邪恶获胜"}</span>`;
    }
    els.onlineActionBar.innerHTML = html;
  }

  /* ============================================================
     Chat
     ============================================================ */

  function renderChats() {
    const html = state.chat.length
      ? state.chat.map((m) => {
          if (m.system) {
            return `<div class="chat-msg is-system"><span class="chat-name">系统</span><span class="chat-text">${esc(m.text)}</span></div>`;
          }
          return `<div class="chat-msg ${m.isSt ? "is-st" : ""}"><span class="chat-name">${esc(m.name)}${m.isSt ? "（ST）" : ""}</span><span class="chat-text">${esc(m.text)}</span></div>`;
        }).join("")
      : `<div class="log-empty">还没有消息。</div>`;
    for (const el of [els.lobbyChatList, els.gameChatList]) {
      if (!el) continue;
      el.innerHTML = html;
      requestAnimationFrame(() => { el.scrollTop = el.scrollHeight; });
    }
  }

  function sendChat(input) {
    const text = input.value.trim();
    if (!text) return;
    if (send("chat:send", { text })) input.value = "";
  }

  /* ============================================================
     Actions
     ============================================================ */

  function handleAction(action) {
    switch (action) {
      case "self-role":
        if (state.you?.isSt) return showToast("说书人没有玩家身份卡。", "gold");
        openRoleReveal(true);
        break;
      case "nominate":
        openNomination();
        break;
      case "vote":
        if (state.prompt?.kind === "vote") openVote(state.prompt.nomination);
        else if (state.game?.voteStatus?.nomination) openVote(state.game.voteStatus.nomination);
        break;
      case "night-action":
        if (state.prompt?.kind === "nightAction") openNightAction();
        break;
      case "night-result":
        if (state.prompt?.kind === "nightResult") openNightResult();
        break;
      case "game-over":
        openGameOver();
        break;
      default:
        break;
    }
  }

  function handleStAction(action) {
    if (!state.you?.isSt) return;
    switch (action) {
      case "start-first-night":
        send("start:firstNight", {});
        break;
      case "night-next":
        send("night:next", {});
        break;
      case "night-skip":
        send("night:next", {});
        break;
      case "grimoire":
        openGrimoire();
        break;
      case "open-nominations":
        send("day:openNominations", {});
        break;
      case "close-vote":
        send("vote:close", {});
        break;
      case "end-nominations":
        send("nominations:end", {});
        break;
      case "day-next":
        send("day:nextNight", {});
        break;
      case "restart":
        send("room:restart", {});
        break;
      default:
        break;
    }
  }

  function copyInvite() {
    if (!state.room) return showToast("还没有加入房间。", "error");
    const link = P2P_MODE
      ? `${location.origin}${location.pathname}?room=${state.room.code}`
      : `${location.origin}/?room=${state.room.code}`;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(link)
        .then(() => showToast("邀请链接已复制。", "gold"))
        .catch(() => window.prompt("复制邀请链接：", link));
    } else {
      window.prompt("复制邀请链接：", link);
    }
  }

  function confirmLeave() {
    if (!state.room) {
      state.room = null;
      render();
      return;
    }
    openModal({
      title: "离开房间？",
      subtitle: state.room.phase === "lobby" ? "会释放座位" : "游戏进行中离开会掉线",
      size: "is-narrow",
      dismissible: true,
      body: `<p>${state.room.phase === "lobby" ? "离开后可以重新加入，但座位会空出来。" : "游戏进行中离开会让你掉线；说书人可以跳过你的步骤或截止投票。"}</p>`,
      footer: `<button class="btn btn-ghost" type="button" data-action="close">取消</button><button class="btn btn-danger" type="button" data-action="confirm-leave">确认离开</button>`,
      handlers: {
        "confirm-leave": () => {
          if (state.voice.joined) leaveVoice();
          send("room:leave", {});
          if (PARTY_MODE) {
            try { state.ws?.close(); } catch (e) { /* ignore */ }
            state.partyRoom = null;
            localStorage.removeItem(PARTY_ROOM_KEY);
          }
          if (P2P_MODE) {
            const transport = state.ws;
            if (transport) {
              transport.onmessage = null;
              transport.onclose = null;
              transport.onerror = null;
              transport.onopen = null;
              transport.onstatus = null;
              setTimeout(() => { try { transport.close(); } catch (e) { /* ignore */ } }, 200);
            }
            releaseWakeLock();
            state.ws = null;
            state.partyRoom = null;
            state.connected = false;
            state.connecting = false;
            state.p2pStatus = "";
            state.p2pAttempt = 0;
            state.p2pMessage = "";
            localStorage.removeItem("botc_p2p_room");
            localStorage.removeItem("botc_p2p_host");
          }
          state.token = null;
          localStorage.removeItem(SESSION_KEY);
          state.room = null;
          state.you = null;
          state.game = null;
          state.st = null;
          state.prompt = null;
          state.chat = [];
          state.homeStep = "cover";
          closeModal();
          history.replaceState(null, "", P2P_MODE ? location.pathname : "/");
          render();
          if (P2P_MODE) connect();
        }
      }
    });
  }

  document.addEventListener("visibilitychange", () => {
    if (!P2P_MODE || document.visibilityState !== "visible") return;
    if (state.connected) requestWakeLock();
    const transport = state.ws;
    if (transport && typeof transport._checkAfterResume === "function") transport._checkAfterResume();
  });
  window.addEventListener("online", () => {
    if (!P2P_MODE) return;
    if (state.connected) requestWakeLock();
    const transport = state.ws;
    if (transport && typeof transport._checkAfterResume === "function") transport._checkAfterResume();
  });
  window.addEventListener("pageshow", () => {
    if (P2P_MODE && state.connected) requestWakeLock();
  });
  window.addEventListener("pagehide", () => {
    if (P2P_MODE) releaseWakeLock();
  });

  /* ============================================================
     Prompts / modals
     ============================================================ */

  function promptKey(prompt) {
    if (!prompt) return "";
    const g = state.game;
    return [
      prompt.kind,
      prompt.type || "",
      prompt.step?.roleId || "",
      prompt.nomination?.id || "",
      g?.night || 0,
      g?.day || 0,
      g?.voteStatus?.votedCount || 0
    ].join("|");
  }

  function maybeOpenPrompt() {
    const prompt = state.prompt;
    if (!prompt) return;
    const key = promptKey(prompt);
    if (!key || key === state.dismissedPromptKey) return;
    if (state.modal?.key === key) return;
    if (key === state.lastOpenedKey && state.modal) return;
    if (prompt.kind === "roleReveal") {
      state.lastOpenedKey = key;
      openRoleReveal(false);
      return;
    }
    if (prompt.kind === "nightAction") {
      state.lastOpenedKey = key;
      openNightAction();
      return;
    }
    if (prompt.kind === "nightResult") {
      state.lastOpenedKey = key;
      openNightResult();
      return;
    }
    if (prompt.kind === "stDecision") {
      state.lastOpenedKey = key;
      openStDecision();
      return;
    }
    if (prompt.kind === "vote") {
      state.lastOpenedKey = key;
      openVote(prompt.nomination);
      return;
    }
    if (prompt.kind === "gameOver") {
      state.lastOpenedKey = key;
      openGameOver();
    }
  }

  function openModal(opts) {
    state.modal = {
      key: opts.key || "",
      auto: !!opts.auto,
      dismissible: opts.dismissible !== false,
      handlers: opts.handlers || {},
      onTarget: opts.onTarget || null,
      onVote: opts.onVote || null,
      onRole: opts.onRole || null
    };
    const size = opts.size ? ` ${opts.size}` : "";
    const close = state.modal.dismissible
      ? `<button class="modal-close" type="button" data-action="close" aria-label="关闭">×</button>`
      : "";
    els.modalRoot.innerHTML = `
      <div class="modal-overlay">
        <div class="modal${size}" role="dialog" aria-modal="true">
          <div class="modal-head">
            <div>
              <h2 class="modal-title">${opts.title || ""}</h2>
              ${opts.subtitle ? `<div class="modal-sub">${opts.subtitle}</div>` : ""}
            </div>
            ${close}
          </div>
          <div class="modal-body">${opts.body || ""}</div>
          ${opts.footer ? `<div class="modal-foot">${opts.footer}</div>` : ""}
        </div>
      </div>
    `;
    document.body.classList.add("modal-open");
    const body = els.modalRoot.querySelector(".modal-body");
    if (body) body.scrollTop = 0;
  }

  function closeModal() {
    if (state.modal?.key) state.dismissedPromptKey = state.modal.key;
    state.modal = null;
    els.modalRoot.innerHTML = "";
    document.body.classList.remove("modal-open");
  }

  function setModalBody(html) {
    const body = els.modalRoot.querySelector(".modal-body");
    if (body) body.innerHTML = html;
  }
  function setModalFooter(html) {
    const modal = els.modalRoot.querySelector(".modal");
    if (!modal) return;
    let foot = modal.querySelector(".modal-foot");
    if (!html) {
      if (foot) foot.remove();
      return;
    }
    if (!foot) {
      foot = document.createElement("div");
      foot.className = "modal-foot";
      modal.appendChild(foot);
    }
    foot.innerHTML = html;
  }

  function showToast(message, type = "") {
    const el = document.createElement("div");
    el.className = `toast ${type === "error" ? "is-error" : type === "gold" ? "is-gold" : ""}`;
    el.textContent = message;
    els.toastRoot.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transform = "translateY(6px)";
      el.style.transition = "0.2s ease";
      setTimeout(() => el.remove(), 220);
    }, 2600);
  }

  /* ============================================================
     Role card
     ============================================================ */

  function roleCardHtml(roleId, opts = {}) {
    const role = ROLES[roleId] || { name: "未知", en: "Unknown", type: "townsfolk", icon: "?", ability: "" };
    const type = TYPES[role.type] || TYPES.townsfolk;
    return `
      <div class="role-card ${opts.compact ? "is-compact" : ""}" style="--role-color:${type.color}">
        <div class="role-card-top">
          <span class="role-type-badge"><span class="dot"></span>${typeLabel(role.type)} · ${teamLabel(type.team)}</span>
          <span class="role-card-icon">${roleIcon(roleId, role.icon || "?")}</span>
        </div>
        <h2>${esc(role.name)}</h2>
        <div class="role-en">${esc(role.en || "")}</div>
        <p class="role-ability">${esc(role.ability || "")}</p>
        <div class="role-card-foot"><span>${opts.footer || "TROUBLE BREWING"}</span><span>${roleNightLabel(role)}</span></div>
      </div>
    `;
  }

  function teamSection(you) {
    let html = "";
    if (you.teammates && you.teammates.length) {
      html += `
        <div class="team-box">
          <h4>你的队友</h4>
          <div class="team-list">
            ${you.teammates.map((t) => `<span class="team-pill"><strong>${esc(t.name)}</strong><small>${t.type === "demon" ? "恶魔" : "爪牙"}</small></span>`).join("")}
          </div>
        </div>
      `;
    }
    if (you.bluffs && you.bluffs.length) {
      html += `
        <div class="team-box is-gold">
          <h4>可伪装角色</h4>
          <div class="team-list">${you.bluffs.map((b) => `<span class="team-pill">${esc(b.name)}</span>`).join("")}</div>
        </div>
      `;
    }
    return html;
  }

  function openRoleReveal(force) {
    const you = state.you;
    if (!you || you.isSt || !you.roleId) return;
    if (!force && you.roleConfirmed) return;
    openModal({
      key: promptKey({ kind: "roleReveal" }),
      auto: !force,
      title: "你的身份",
      subtitle: "只有你能看到这张卡",
      size: "is-role",
      dismissible: true,
      body: `${roleCardHtml(you.roleId)}${teamSection(you)}`,
      footer: you.roleConfirmed
        ? `<button class="btn btn-ghost" type="button" data-action="close">关闭</button>`
        : `<button class="btn btn-primary" type="button" data-action="confirm-role">确认身份</button>`,
      handlers: {
        "confirm-role": () => {
          send("role:confirm", {});
          closeModal();
          showToast("身份已确认，等待说书人开始首夜。", "gold");
        }
      }
    });
  }

  /* ============================================================
     Night
     ============================================================ */

  function openNightAction() {
    const prompt = state.prompt;
    if (!prompt || prompt.kind !== "nightAction") return;
    const step = prompt.step;
    state.nightSelected = [];
    const isInfo = step.mode === "info" || step.mode === "spy";
    const max = step.mode === "chooseTwo" ? 2 : 1;
    const refresh = () => {
      setModalBody(nightBody(step, max));
      setModalFooter(nightFooter(step, max, isInfo));
    };

    openModal({
      key: promptKey(prompt),
      auto: true,
      title: `第 ${state.game?.night || ""} 夜 · ${step.roleName}`,
      subtitle: "你的行动只对你的设备可见",
      size: "is-narrow is-vigil",
      dismissible: true,
      body: nightBody(step, max),
      footer: nightFooter(step, max, isInfo),
      handlers: {
        "night-info": () => {
          send("night:submit", { targetIds: [] });
          closeModal();
          showToast("已提交，等待说书人推进。", "gold");
        },
        "night-confirm": () => {
          if (state.nightSelected.length !== max) return showToast(`请选择 ${max} 名玩家。`, "error");
          send("night:submit", { targetIds: state.nightSelected });
          closeModal();
          showToast("已提交，等待说书人推进。", "gold");
        }
      },
      onTarget: (id) => {
        if (max === 1) state.nightSelected = [id];
        else {
          const idx = state.nightSelected.indexOf(id);
          if (idx >= 0) state.nightSelected.splice(idx, 1);
          else if (state.nightSelected.length < 2) state.nightSelected.push(id);
          else return showToast("最多选择两名玩家。", "error");
        }
        refresh();
      }
    });
    state.modalRefresh = refresh;
  }

  function nightBody(step, max) {
    const role = ROLES[step.roleId];
    let note = "";
    if (step.roleId === "monk") note = "不能选择自己。";
    if (step.roleId === "butler") note = "不能选择自己。";
    if (step.roleId === "fortune_teller") note = "选择两名不同的玩家。";
    if (step.roleId === "imp") note = "选择自己会触发传位；选择死者不会造成死亡。";
    if (step.roleId === "poisoner") note = "可以选死者，但通常浪费。";
    if (step.roleId === "ravenkeeper") note = "你已在夜间死亡；选择一名玩家得知其角色。";

    let body = `
      <div class="step-hero">
        <div class="step-icon">${roleIcon(step.roleId, role?.icon || "🌙")}</div>
        <div class="step-kicker">${step.mode === "spy" ? "GRIMOIRE" : step.mode === "info" ? "INFORMATION" : "CHOOSE"}</div>
        <h3 class="step-title">${esc(step.roleName)}</h3>
        <p class="step-desc">${esc(step.ability || "")}</p>
        ${note ? `<p class="muted" style="font-size:10.5px;">${esc(note)}</p>` : ""}
      </div>
    `;
    if (step.mode === "info") {
      
      return body;
    }
    if (step.mode === "spy") {
      body += `<div class="rules-block" style="text-align:center;"><p>查看魔典：所有玩家的角色、生死与状态。</p></div>`;
      return body;
    }
    const self = state.you?.id;
    const cards = state.room.players.map((p) => {
      const selected = state.nightSelected.includes(p.engineId);
      const disabled = (step.roleId === "monk" || step.roleId === "butler") && p.id === self;
      return `
        <button type="button" class="target-card ${selected ? "is-selected" : ""} ${p.alive ? "" : "is-dead"}" data-engine-id="${p.engineId}" ${disabled ? "disabled" : ""}>
          <span class="target-seat">${p.seat + 1}</span><span class="target-name">${esc(p.name)}</span>
          <span class="target-role">${p.alive ? "存活" : "已死亡"}</span>
          ${p.id === self ? `<span class="target-meta">当前玩家</span>` : ""}
        </button>
      `;
    }).join("");
    body += `<div class="selection-count"><span>已选择 <strong>${state.nightSelected.length}</strong> / ${max}</span><span>点击卡片</span></div><div class="target-grid">${cards}</div>`;
    return body;
  }

  function nightFooter(step, max, isInfo) {
    if (isInfo) {
      return `<button class="btn btn-primary" type="button" data-action="night-info">${step.mode === "spy" ? "查看魔典" : "查看信息"}</button>`;
    }
    const disabled = state.nightSelected.length !== max;
    return `<button class="btn btn-primary" type="button" data-action="night-confirm" ${disabled ? "disabled" : ""}>确认选择</button>`;
  }

  function openNightResult() {
    if (state.prompt?.kind !== "nightResult") return;
    openModal({
      key: promptKey(state.prompt),
      auto: true,
      title: "夜晚信息",
      subtitle: "只有你能看到",
      size: state.prompt.display?.kind === "grimoire" ? "is-wide" : "is-narrow",
      dismissible: true,
      body: displayHtml(state.prompt.display),
      footer: `<button class="btn btn-primary" type="button" data-action="close">知道了</button>`
    });
  }

  function openStDecision() {
    const p = state.prompt;
    if (!p || p.kind !== "stDecision") return;
    state.impSelected = null;
    state.mayorSelected = null;
    const refresh = () => {
      const cards = (p.candidates || []).map((c) => `
        <button type="button" class="target-card ${(p.type === "impTransfer" ? state.impSelected : state.mayorSelected) === c.id ? "is-selected" : ""}" data-engine-id="${c.id}">
          <span class="target-seat">${state.room.players.find((x) => x.engineId === c.id)?.seat + 1 || ""}</span>
          <span class="target-name">${esc(c.name)}</span>
          <span class="target-role">${p.type === "impTransfer" ? "接替恶魔" : "转移死亡"}</span>
        </button>
      `).join("");
      setModalBody(`
        <div class="step-hero">
          <div class="step-icon">${p.type === "impTransfer" ? "👹" : "🎩"}</div>
          <div class="step-kicker">STORYTELLER</div>
          <h3 class="step-title">${p.type === "impTransfer" ? "小恶魔传位" : "市长转移死亡"}</h3>
          <p class="step-desc">${p.type === "impTransfer" ? "选择一名存活爪牙接替。新恶魔当夜不再行动。" : `市长 ${esc(p.mayorName || "")} 被袭击。选择代替死亡的玩家，或让市长死亡。`}</p>
        </div>
        <div class="target-grid">${cards}</div>
      `);
      setModalFooter(p.type === "impTransfer"
        ? `<button class="btn btn-primary" type="button" data-action="st-imp" ${state.impSelected ? "" : "disabled"}>确认接替</button>`
        : `<button class="btn btn-ghost" type="button" data-action="st-mayor-no">不转移，市长死亡</button><button class="btn btn-primary" type="button" data-action="st-mayor-yes" ${state.mayorSelected ? "" : "disabled"}>确认转移</button>`);
    };

    openModal({
      key: promptKey(p),
      auto: true,
      title: "说书人裁定",
      subtitle: "玩家设备会等待",
      size: "is-narrow",
      dismissible: false,
      body: "",
      footer: "",
      handlers: {
        "st-imp": () => {
          send("night:stDecision", { targetId: state.impSelected });
          closeModal();
        },
        "st-mayor-no": () => {
          send("night:stDecision", { redirectId: null });
          closeModal();
        },
        "st-mayor-yes": () => {
          send("night:stDecision", { redirectId: state.mayorSelected });
          closeModal();
        }
      },
      onTarget: (id) => {
        if (p.type === "impTransfer") state.impSelected = id;
        else state.mayorSelected = id;
        refresh();
      }
    });
    state.modalRefresh = refresh;
    refresh();
  }

  function displayHtml(display) {
    if (!display) return `<p class="muted">没有可显示的信息。</p>`;
    if (display.kind === "pair") {
      const a = getEnginePlayer(display.candidates?.[0]);
      const b = getEnginePlayer(display.candidates?.[1]);
      return `
        <div class="result-card">
          <div class="result-kicker">INFORMATION</div>
          <h3 class="result-title">你看到两个人影</h3>
          <div class="result-pair">
            ${a ? `<span class="player-pill"><span class="seat">${a.seat + 1}</span>${esc(a.name)}</span>` : ""}
            ${b ? `<span class="player-pill"><span class="seat">${b.seat + 1}</span>${esc(b.name)}</span>` : ""}
          </div>
          <p class="result-text">其中一人是 <span class="role-inline" style="color:${roleColor(display.roleId)}">${roleIcon(display.roleId, ROLES[display.roleId]?.icon || "")} ${esc(roleName(display.roleId))}</span>。</p>
        </div>
      `;
    }
    if (display.kind === "number") {
      return `<div class="result-card"><div class="result-kicker">NUMBER</div><div class="result-number">${display.value}</div><p class="result-text">${esc(display.text)}</p></div>`;
    }
    if (display.kind === "yesno") {
      return `<div class="result-card"><div class="result-kicker">YES / NO</div><div class="result-yesno">${display.value ? "是" : "否"}</div><p class="result-text">${esc(display.text)}</p></div>`;
    }
    if (display.kind === "role") {
      return `<div class="result-card"><div class="result-kicker">CHARACTER</div><h3 class="result-title">${esc(display.text)}</h3><div style="margin-top:14px;">${roleCardHtml(display.roleId, { compact: true })}</div></div>`;
    }
    if (display.kind === "grimoire") {
      return `<div class="result-card" style="text-align:left;"><div class="result-kicker">GRIMOIRE</div><h3 class="result-title">魔典</h3>${grimoireTable(display.entries, false)}</div>`;
    }
    if (display.kind === "no_outsiders") {
      return `<div class="result-card"><div class="result-kicker">INFORMATION</div><h3 class="result-title">没有外来者</h3><p class="result-text">${esc(display.text)}</p></div>`;
    }
    if (display.kind === "none") {
      return `<div class="result-card"><div class="result-kicker">NO INFORMATION</div><h3 class="result-title">没有信息</h3><p class="result-text">${esc(display.text)}</p></div>`;
    }
    return `<div class="result-card"><div class="result-kicker">NIGHT</div><h3 class="result-title">${esc(display.title || "已记录")}</h3><p class="result-text">${esc(display.text || "")}</p></div>`;
  }

  /* ============================================================
     Day: nomination / vote
     ============================================================ */

  function openNomination() {
    const game = state.game;
    if (!game?.canNominate) return showToast("现在不能提名。", "gold");
    const nominees = state.room.players.filter((p) => p.alive && p.engineId && !game.nomineesToday.includes(p.engineId));
    if (!nominees.length) return showToast("今天没有可被提名的人了。", "gold");
    let selected = null;
    const refresh = () => {
      const cards = nominees.map((p) => `
        <button type="button" class="nominee-card ${selected === p.engineId ? "is-selected" : ""}" data-engine-id="${p.engineId}">
          <span class="seat">${p.seat + 1}</span>${esc(p.name)}
        </button>
      `).join("");
      setModalBody(`
        <div class="rules-block"><h3>提名</h3><p>提名后进入投票。每人每天只能提名一次、被提名一次；达到存活人数 50%（向上取整）且最高票才会被处决。</p></div>
        <div class="nominee-grid">${cards}</div>
      `);
      setModalFooter(`<button class="btn btn-primary" type="button" data-action="submit-nomination" ${selected ? "" : "disabled"}>确认提名</button>`);
    };
    openModal({
      title: "提名",
      subtitle: "选择被提名者",
      size: "is-narrow",
      dismissible: true,
      body: "",
      footer: "",
      handlers: {
        "submit-nomination": () => {
          send("nomination:create", { nomineeId: selected });
          closeModal();
        }
      },
      onTarget: (id) => {
        selected = id;
        refresh();
      }
    });
    state.modalRefresh = refresh;
    refresh();
  }

  function openVote(nomination) {
    if (!nomination) return;
    openModal({
      key: promptKey({ kind: "vote", nomination }),
      auto: true,
      title: "投票",
      subtitle: `${nomination.nominatorName} 提名 ${nomination.nomineeName}`,
      size: "is-narrow",
      dismissible: true,
      body: `
        <div class="online-vote-head">
          <div class="title"><strong>${esc(nomination.nomineeName)}</strong> 是否处决？</div>
          <div class="threshold">阈值 ${nomination.threshold || "?"} 票</div>
        </div>
        <p class="vote-note">幽灵票只在投“赞成”时消耗；管家若主人未投赞成，不能投赞成。</p>
        <div class="vote-choice">
          <button class="vote-btn" type="button" data-vote="yes">赞成</button>
          <button class="vote-btn" type="button" data-vote="no">反对</button>
          <button class="vote-btn" type="button" data-vote="abstain">弃权</button>
        </div>
      `,
      footer: `<button class="btn btn-ghost" type="button" data-action="close">稍后再投</button>`,
      onVote: (vote) => {
        send("vote:cast", { vote });
        closeModal();
        showToast("已投票。", "gold");
      }
    });
  }

  /* ============================================================
     Game over / grimoire / rules
     ============================================================ */

  function openGameOver() {
    if (state.room?.phase !== "ended") return;
    const isGood = state.game?.winner === "good";
    const rows = state.room.players.map((p) => `
      <tr>
        <td>${p.seat + 1}</td>
        <td>${esc(p.name)}</td>
        <td style="color:${roleColor(p.roleId)};font-weight:600;">${esc(p.roleName || roleName(p.roleId))}</td>
        <td class="${p.team === "evil" ? "team-evil" : "team-good"}">${p.team === "evil" ? "邪恶" : "好人"}</td>
        <td>${p.alive ? "存活" : "死亡"}</td>
      </tr>
    `).join("");
    openModal({
      key: promptKey({ kind: "gameOver" }),
      auto: true,
      title: "游戏结束",
      subtitle: "全部角色揭示",
      size: `is-wide is-gameover ${isGood ? "is-good" : "is-evil"}`,
      dismissible: true,
      body: `
        <div class="winner-banner ${isGood ? "is-good" : "is-evil"}">
          <div class="winner-kicker">WINNER</div>
          <h3 class="winner-title">${isGood ? "好人获胜" : "邪恶获胜"}</h3>
          <div class="winner-reason">${esc(state.game?.endReason || "")}</div>
        </div>
        <div class="grimoire-wrap">
          <table class="reveal-table">
            <thead><tr><th>#</th><th>玩家</th><th>角色</th><th>阵营</th><th>结局</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      `,
      footer: `
        <button class="btn btn-ghost" type="button" data-action="close">关闭</button>
        ${state.you?.isSt ? `<button class="btn btn-primary" type="button" data-action="restart-room">再来一局</button>` : ""}
      `,
      handlers: {
        "restart-room": () => {
          send("room:restart", {});
          closeModal();
        }
      }
    });
  }

  function grimoireTable(entries, isSt) {
    const list = entries || [];
    const aliveCount = list.filter((e) => e.alive).length;
    const impairedCount = list.filter((e) => e.poisoned || e.drunk).length;
    const legend = Object.entries(TYPES).map(([key, t]) =>
      `<span class="grimoire-legend-item"><i style="--dot:${t.color}"></i>${esc(t.label)}</span>`
    ).join("");
    const cards = list.map((e) => {
      const role = ROLES[e.roleId] || null;
      const rid = e.roleId;
      const roleLabel = e.roleName || (role ? role.name : roleName(rid));
      const type = (role && role.type) || e.type || roleType(rid);
      const typeInfo = TYPES[type] || TYPES.townsfolk;
      const icon = roleIcon(e.roleId, role && role.icon ? role.icon : "?");
      const status = [];
      if (e.poisoned) status.push(`<span class="grimoire-chip is-poison">中毒</span>`);
      if (e.drunk) status.push(`<span class="grimoire-chip is-poison">酒鬼</span>`);
      if (e.protected) status.push(`<span class="grimoire-chip is-protect">保护</span>`);
      if (!e.alive && e.ghostVote === false) status.push(`<span class="grimoire-chip is-muted">幽灵票已用</span>`);
      if (!status.length) status.push(`<span class="grimoire-chip is-normal">正常</span>`);
      const notes = [];
      if (e.redHerring) notes.push(`<span class="grimoire-note is-red">红鲱鱼</span>`);
      if (e.newImp) notes.push(`<span class="grimoire-note is-demon">新恶魔</span>`);
      if (e.master) notes.push(`<span class="grimoire-note">主人：${esc(e.master)}</span>`);
      if (e.drunk && e.believedRole) notes.push(`<span class="grimoire-note">假身份：${esc(e.believedRole)}</span>`);
      if (isSt && e.registerAs && e.registerAs !== "actual") notes.push(`<span class="grimoire-note">登记：${esc(e.registerAs)}</span>`);
      return `<article class="grimoire-card${e.alive ? "" : " is-dead"}${e.poisoned || e.drunk ? " is-impaired" : ""}${e.protected ? " is-protected" : ""}" role="listitem" data-seat="${e.seat + 1}" data-role-id="${esc(rid)}" data-team="${esc(typeInfo.team)}" style="--role-color:${roleColor(rid)}">
        <div class="gc-top">
          <span class="gc-seat">SEAT ${String(e.seat + 1).padStart(2, "0")}</span>
          <span class="gc-state ${e.alive ? "is-alive" : "is-dead"}">${e.alive ? "存活" : "死亡"}</span>
        </div>
        <div class="gc-main">
          <span class="gc-icon" aria-hidden="true">${icon}</span>
          <div class="gc-ident">
            <div class="gc-name">${esc(e.name)}</div>
            <div class="gc-role"><span>${esc(roleLabel)}</span><span class="gc-type">${esc(typeInfo.label || typeLabel(type))}</span></div>
          </div>
        </div>
        <div class="gc-tags">${status.join("")}</div>
        ${notes.length ? `<div class="gc-notes">${notes.join("")}</div>` : ""}
      </article>`;
    }).join("");
    return `
      <div class="grimoire" data-grimoire-view="${isSt ? "storyteller" : "player"}" data-count="${list.length}">
        <div class="grimoire-banner">
          <div class="grimoire-stats">
            <div class="grimoire-stat"><span class="gs-key">在场</span><span class="gs-val">${list.length}</span></div>
            <div class="grimoire-stat"><span class="gs-key">存活</span><span class="gs-val is-alive">${aliveCount}</span></div>
            <div class="grimoire-stat"><span class="gs-key">死亡</span><span class="gs-val is-dead">${list.length - aliveCount}</span></div>
            <div class="grimoire-stat"><span class="gs-key">受干扰</span><span class="gs-val is-impaired">${impairedCount}</span></div>
          </div>
          <div class="grimoire-legend" aria-label="角色类型图例">${legend}</div>
        </div>
        <div class="grimoire-section-label"><span>暗流涌动</span><i></i><span>${list.length} 名玩家</span></div>
        <div class="grimoire-grid" role="list">${cards}</div>
      </div>
    `;
  }

  function openGrimoire() {
    if (!state.you?.isSt || !state.st) return;
    const entries = state.st.grimoire || [];
    const alive = entries.filter((e) => e.alive).length;
    openModal({
      key: "grimoire",
      title: "魔典",
      subtitle: `说书人视角 · ${entries.length} 名玩家 · ${alive} 人存活 · 仅你可见`,
      size: "is-wide is-grimoire",
      dismissible: true,
      body: grimoireTable(entries, true),
      footer: `<button class="btn btn-ghost" type="button" data-action="close">关闭</button>`
    });
  }

  function openRules() {
    const chips = D.ROLE_LIST.map((id) => {
      const role = ROLES[id];
      return `<button type="button" class="role-chip" data-role-id="${id}"><span class="chip-icon">${roleIcon(id, role.icon)}</span><span class="chip-name">${esc(role.name)}<span class="chip-type">${typeLabel(role.type)}</span></span></button>`;
    }).join("");
    openModal({
      title: "规则速查",
      subtitle: "《暗流涌动》· 联机版",
      size: "is-wide is-rules",
      dismissible: true,
      body: `
        <div class="rules-block"><h3>四句话</h3><ol><li>好人要处决恶魔；邪恶要活到最后。</li><li>白天讨论、提名、投票；晚上闭眼行动。</li><li>死了还能说话，但只能再投一次票，不能提名。</li><li>说书人可能给你假信息——你可能醉了、被毒了，或被“登记”骗了。</li></ol></div>
        <div class="rules-block"><h3>胜负</h3><p>好人：恶魔死亡且无接替；或市长在 3 人存活且当天无人被处决时触发。邪恶：只剩 2 人存活（不含旅行者）；或圣徒被处决；或所有存活玩家均为邪恶。</p></div>
        <div class="rules-block"><h3>投票</h3><p>达到存活人数 50%（向上取整）且最高票才处决；平票或未达阈值无人被处决。死亡玩家整局只有一枚幽灵票。</p></div>
        <h3 style="margin-top:16px;">角色图鉴</h3><div class="role-grid">${chips}</div>
      `,
      footer: `<button class="btn btn-ghost" type="button" data-action="close">关闭</button>`,
      onRole: (roleId) => openRoleDetail(roleId)
    });
  }

  function openRoleDetail(roleId) {
    const role = ROLES[roleId];
    if (!role) return;
    openModal({
      title: role.name,
      subtitle: `${typeLabel(role.type)} · ${role.en}`,
      size: "is-role",
      dismissible: true,
      body: roleCardHtml(roleId),
      footer: `<button class="btn btn-ghost" type="button" data-action="close">关闭</button>`
    });
  }

  /* ============================================================
     Boot
     ============================================================ */

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
