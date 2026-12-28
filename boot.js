/* Static P2P transport: WebRTC data channels, public MQTT for signaling only. */
(function () {
  const ROOM_KEY = "botc_p2p_room";
  const HOST_KEY = "botc_p2p_host";
  const TOPIC_PREFIX = "botc-p2p-v1/";
  const BROKERS = [
    // mqtt-dashboard.com is the same public HiveMQ broker as broker.hivemq.com
    // but resolves independently; in some networks only one of the two works.
    "wss://mqtt-dashboard.com:8884/mqtt",
    "wss://broker.emqx.io:8084/mqtt",
    "wss://test.mosquitto.org:8081/mqtt",
    "wss://broker.hivemq.com:8884/mqtt"
  ];
  // Public brokers are best-effort and often fail one attempt then recover.
  // Dial all of them in parallel, keep retrying failed ones with backoff, and
  // only report a network failure after this initial connect budget.
  const SIG_RETRY_DELAYS = [1500, 3000, 5000, 8000, 12000];
  const SIG_CONNECT_DEADLINE = 18000;
  // A data channel is independent of MQTT, so it needs its own liveness check.
  const HEARTBEAT_INTERVAL = 8000;
  const HEARTBEAT_TIMEOUT = 36000;
  const GUEST_RECONNECT_BUDGET = 300000;
  const RECONNECT_BACKOFF = [600, 1500, 3000, 5000, 8000];
  const ICE = {
    iceServers: [
      { urls: "stun:stun.qq.com:3478" },
      { urls: "stun:stun.miwifi.com:3478" },
      { urls: "stun:stun.chat.bilibili.com:3478" },
      { urls: "stun:stun.l.google.com:19302" }
    ]
  };

  function randomId() {
    return Math.random().toString(36).slice(2, 12);
  }

  function randomCode() {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let code = "";
    for (let i = 0; i < 6; i += 1) code += chars[Math.floor(Math.random() * chars.length)];
    return code;
  }

  function delay(fn, ms = 0) {
    setTimeout(fn, ms);
  }

  class Conn {
    constructor(sendFn, closeFn) {
      this._send = sendFn;
      this._close = closeFn;
      this.state = null;
    }
    send(data) {
      try { this._send(data); } catch (e) { /* ignore */ }
    }
    close() {
      try { this._close && this._close(); } catch (e) { /* ignore */ }
    }
    setState(state) {
      this.state = state;
    }
  }

  async function createHostServer(code) {
    const RoomServer = window.RoomServer;
    const connections = new Set();
    const storage = {
      async get(key) {
        try {
          const raw = localStorage.getItem(`botc_p2p_${code}_${key}`);
          return raw ? JSON.parse(raw) : undefined;
        } catch (e) {
          return undefined;
        }
      },
      async put(key, value) {
        try {
          localStorage.setItem(`botc_p2p_${code}_${key}`, JSON.stringify(value));
        } catch (e) {
          /* quota */
        }
      }
    };
    const fakeRoom = { id: code, storage, getConnections: () => Array.from(connections) };
    const server = new RoomServer(fakeRoom);
    server._p2pConnections = connections;
    await server.onStart();
    return server;
  }

  /* Connect to ONE public broker. Resolves once the topic subscription is live.
     A rejection here never stops the other brokers from being tried. A client
     that connected stays alive: MQTT.js reconnects it and restores the topic
     subscription automatically while the transport still needs signaling. */
  function openBroker(url, topic, onMessage) {
    return new Promise((resolve, reject) => {
      let settled = false;
      const client = mqtt.connect(url, {
        clientId: "botc_" + randomId(),
        clean: true,
        reconnectPeriod: 2000,
        resubscribe: true,
        connectTimeout: 13000
      });
      const timer = setTimeout(() => finish(new Error("timeout")), 15000);
      // Keep a permanent listener: MQTT.js emits `error` again on every failed
      // automatic reconnect after the initial `once` listener has been used.
      client.on("error", () => {});

      function finish(err) {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (err) {
          try { client.end(true); } catch (e) { /* ignore */ }
          reject(err);
        } else {
          resolve(client);
        }
      }

      client.once("connect", () => {
        if (settled) return;
        client.subscribe(topic, { qos: 0 }, (err) => finish(err || null));
      });
      client.on("message", (t, payload) => {
        try { onMessage(JSON.parse(payload.toString())); } catch (e) { /* ignore malformed */ }
      });
      client.once("error", (err) => finish(err || new Error("error")));
      client.once("close", () => finish(new Error("closed")));
    });
  }

  /* Race all public brokers in parallel instead of stopping at the first one
     that answers. Host and guests can land on different brokers (or one side
     may have a provider blocked), so signaling is broadcast over every live
     broker and arriving copies are de-duplicated by `_sig` on the receiver.
     Resolves with the first live client; `onClient` is called for each broker
     that joins later, and the client array stays live for broadcasting.
     Failed brokers are retried with backoff until the initial connect budget
     expires or the returned promise's `cancel()` is called. */
  function connectMqtt(topic, onMessage, onClient) {
    const state = { cancelled: false, finished: false, timers: new Set() };
    const pending = new Promise((resolve, reject) => {
      const deadlineTimer = setTimeout(() => {
        if (state.finished) return;
        state.finished = true;
        state.cancelled = true;
        for (const timer of state.timers) clearTimeout(timer);
        state.timers.clear();
        reject(new Error("信令服务器连接失败，请检查网络后重试。"));
      }, SIG_CONNECT_DEADLINE);
      state.timers.add(deadlineTimer);
      for (const url of BROKERS) {
        let retries = 0;
        const attempt = () => {
          if (state.cancelled) return;
          openBroker(url, topic, onMessage).then((client) => {
            if (state.cancelled) {
              try { client.end(true); } catch (e) { /* ignore */ }
              return;
            }
            if (!state.finished) {
              state.finished = true;
              clearTimeout(deadlineTimer);
              resolve(client);
            }
            try { onClient(client); } catch (e) { /* ignore */ }
          }).catch(() => {
            if (state.cancelled) return;
            const wait = SIG_RETRY_DELAYS[Math.min(retries, SIG_RETRY_DELAYS.length - 1)];
            retries += 1;
            const timer = setTimeout(() => {
              state.timers.delete(timer);
              attempt();
            }, wait);
            state.timers.add(timer);
          });
        };
        attempt();
      }
    });
    pending.cancel = () => {
      state.cancelled = true;
      for (const timer of state.timers) clearTimeout(timer);
      state.timers.clear();
    };
    return pending;
  }

  class P2PTransport {
    constructor() {
      this.readyState = 0;
      this.onopen = null;
      this.onmessage = null;
      this.onclose = null;
      this.onerror = null;
      this.mode = null;
      this.code = null;
      this.client = null;
      this.clients = [];
      this.server = null;
      this.localConn = null;
      this.connections = null;
      this.peers = new Map();
      this.data = null;
      this.guestId = null;
      this.pending = [];
      this.started = false;
      this.topic = null;
      this.hostId = null;
      this.joinTimer = null;
      this.joinHeartbeat = null;
      this._sigSeq = 0;
      this._seenSignals = new Map();
      // Candidates can arrive before the matching offer/answer has been
      // applied, especially when copies race across different brokers. Hold
      // them until the remote description exists instead of discarding them.
      this.pendingGuestIce = [];
      this._sigCancel = null;
      this.guestPc = null;
      // Stability state. The host keeps its state in localStorage; a guest
      // retries signaling for the same room when its WebRTC link drops.
      this.onstatus = null;
      this._destroyed = false;
      this._heartbeatTimer = null;
      this._lastPong = 0;
      this._reconnecting = false;
      this._reconnectTimer = null;
      this._guestReconnectAttempt = 0;
      this._guestReconnectUntil = 0;
      this._guestToken = null;
      this._guestGen = 0;
      this._visibilityTimer = null;
      this._onWake = () => this._checkAfterResume();
      document.addEventListener("visibilitychange", this._onWake);
      window.addEventListener("online", this._onWake);
      delay(() => {
        if (this.readyState !== 0) return;
        this.readyState = 1;
        if (this.onopen) this.onopen();
      }, 0);
    }

    _notifyStatus(state, extra = {}) {
      try {
        if (this.onstatus) this.onstatus(Object.assign({ state }, extra));
      } catch (e) { /* UI must never break transport */ }
    }

    _sendControl(dc, msg) {
      if (!dc || dc.readyState !== "open") return;
      try { dc.send(JSON.stringify(msg)); } catch (e) { /* ignore */ }
    }

    /* Application-level heartbeat over the data channel. MQTT is deliberately
       ended once a call is live, so signaling cannot detect a dead tunnel. */
    _handleControl(raw, peer) {
      let msg;
      try { msg = JSON.parse(String(raw)); } catch (e) { return false; }
      if (!msg || typeof msg.type !== "string" || msg.type.indexOf("__p2p:") !== 0) return false;
      const now = Date.now();
      if (msg.type === "__p2p:ping") {
        if (peer) peer.lastPong = now;
        else if (this.mode === "guest") this._lastPong = now;
        this._sendControl(peer ? peer.dc : this.data, { type: "__p2p:pong", ts: msg.ts || now });
      } else if (msg.type === "__p2p:pong") {
        if (peer) peer.lastPong = now;
        else if (this.mode === "guest") this._lastPong = now;
      }
      return true;
    }

    _ensureHeartbeat() {
      if (this._heartbeatTimer || this.readyState !== 1 || this._destroyed) return;
      this._heartbeatTimer = setInterval(() => this._heartbeatTick(), HEARTBEAT_INTERVAL);
    }

    _stopHeartbeat() {
      if (this._heartbeatTimer) clearInterval(this._heartbeatTimer);
      this._heartbeatTimer = null;
    }

    _heartbeatTick() {
      if (this.readyState !== 1 || this._destroyed) return;
      const now = Date.now();
      if (this.mode === "host") {
        for (const [guestId, peer] of Array.from(this.peers)) {
          if (this.peers.get(guestId) !== peer) continue;
          const dc = peer.dc;
          if (!dc || dc.readyState === "closed" || dc.readyState === "closing") {
            this._dropHostPeer(guestId, peer, true);
            continue;
          }
          if (dc.readyState !== "open") continue;
          if (now - (peer.lastPong || peer.createdAt || now) > HEARTBEAT_TIMEOUT) {
            this._dropHostPeer(guestId, peer, true);
            continue;
          }
          this._sendControl(dc, { type: "__p2p:ping", ts: now });
        }
        if (!this.peers.size) this._stopHeartbeat();
      } else if (this.mode === "guest" && !this._reconnecting) {
        if (!this.data || this.data.readyState !== "open") return;
        if (now - (this._lastPong || now) > HEARTBEAT_TIMEOUT) {
          this._beginGuestReconnect("心跳超时");
          return;
        }
        this._sendControl(this.data, { type: "__p2p:ping", ts: now });
      }
    }

    _receive(raw) {
      if (this.readyState !== 1) return;
      let parsed = null;
      try { parsed = JSON.parse(String(raw)); } catch (e) { /* some frames are opaque */ }
      if (this.mode === "guest" && parsed && parsed.type === "session" && parsed.token) {
        this._guestToken = String(parsed.token);
      }
      if (this.onmessage) this.onmessage({ data: String(raw) });
      if (this.mode === "guest" && parsed && parsed.type === "error" &&
          /会话已失效|请重新加入/.test(String(parsed.message || ""))) {
        // The host forgot this seat; retrying would loop forever.
        this._reconnecting = false;
        clearTimeout(this._reconnectTimer);
        clearTimeout(this._visibilityTimer);
        this._reconnectTimer = null;
        this._visibilityTimer = null;
        this._stopHeartbeat();
        this._notifyStatus("disconnected", { message: String(parsed.message || "会话已失效，请重新加入房间。") });
        this._closeLocal();
      }
    }

    _error(err) {
      const message = err && err.message ? err.message : "P2P 连接失败";
      if (this.onerror) this.onerror({ message });
      if (this.onmessage) this.onmessage({ data: JSON.stringify({ type: "error", message }) });
    }

    _closeLocal() {
      if (this.readyState === 3) return;
      this._stopHeartbeat();
      this.readyState = 3;
      if (this.onclose) this.onclose();
    }

    _publish(msg) {
      if (!this.topic || !this.clients.length) return;
      const from = this.hostId || this.guestId || "botc";
      const out = Object.assign({}, msg, { _sig: from + ":" + (++this._sigSeq) });
      let text;
      try { text = JSON.stringify(out); } catch (e) { return; }
      for (const client of this.clients.slice()) {
        if (!client || !client.connected) continue;
        try { client.publish(this.topic, text, { qos: 0 }); } catch (e) { /* ignore */ }
      }
    }

    /* Every signal is pushed to every broker. The same message (same `_sig`)
       may therefore arrive several times; only the first copy is handled. */
    _dispatchSignal(msg, role) {
      if (!msg || typeof msg !== "object") return;
      if (msg._sig) {
        if (this._seenSignals.has(msg._sig)) return;
        this._seenSignals.set(msg._sig, Date.now());
        if (this._seenSignals.size > 600) {
          const cutoff = Date.now() - 90000;
          for (const [key, seen] of this._seenSignals) {
            if (seen < cutoff) this._seenSignals.delete(key);
          }
          while (this._seenSignals.size > 600) {
            this._seenSignals.delete(this._seenSignals.keys().next().value);
          }
        }
      }
      try {
        const pending = role === "host" ? this.onHostSignal(msg) : this.onGuestSignal(msg);
        if (pending && pending.catch) pending.catch(() => {});
      } catch (e) { /* ignore */ }
    }

    _cleanupPeer(peer) {
      if (!peer) return;
      peer.closed = true;
      const dc = peer.dc;
      const pc = peer.pc;
      if (dc) {
        dc.onopen = null;
        dc.onmessage = null;
        dc.onclose = null;
        dc.onerror = null;
        try { if (dc.readyState !== "closed") dc.close(); } catch (e) { /* ignore */ }
      }
      if (pc) {
        pc.onicecandidate = null;
        pc.onconnectionstatechange = null;
        pc.ondatachannel = null;
        try { pc.close(); } catch (e) { /* ignore */ }
      }
      if (this.connections) this.connections.delete(peer.conn);
    }

    _dropHostPeer(guestId, peer, notifyServer) {
      if (this.peers.get(guestId) !== peer) return;
      this.peers.delete(guestId);
      this._cleanupPeer(peer);
      if (notifyServer && this.server) {
        try {
          const done = this.server.onClose(peer.conn);
          if (done && done.catch) done.catch(() => {});
        } catch (e) { /* ignore */ }
      }
      if (!this.peers.size) this._stopHeartbeat();
    }

    _resetGuestLink() {
      this._stopHeartbeat();
      this._stopJoinRetry();
      this._endClients();
      this._guestGen += 1;
      const pc = this.guestPc;
      const dc = this.data;
      this.guestPc = null;
      this.data = null;
      this.pendingGuestIce = [];
      this._lastPong = 0;
      if (dc) {
        dc.onopen = null;
        dc.onmessage = null;
        dc.onclose = null;
        dc.onerror = null;
        try { if (dc.readyState !== "closed") dc.close(); } catch (e) { /* ignore */ }
      }
      if (pc) {
        pc.ondatachannel = null;
        pc.onicecandidate = null;
        pc.onconnectionstatechange = null;
        try { pc.close(); } catch (e) { /* ignore */ }
      }
    }

    _beginGuestReconnect(reason) {
      if (this.mode !== "guest" || this.readyState !== 1 || this._destroyed || this._reconnecting) return;
      this._reconnecting = true;
      this._guestReconnectAttempt = 0;
      this._guestReconnectUntil = Date.now() + GUEST_RECONNECT_BUDGET;
      this._notifyStatus("reconnecting", { attempt: 0, message: "连接中断，正在自动重连…", reason: String(reason || "") });
      this._resetGuestLink();
      this._scheduleGuestReconnect(300);
    }

    _scheduleGuestReconnect(waitMs) {
      if (!this._reconnecting || this.readyState !== 1 || this._destroyed) return;
      clearTimeout(this._reconnectTimer);
      if (Date.now() >= this._guestReconnectUntil) {
        this._giveUpGuestReconnect();
        return;
      }
      this._reconnectTimer = setTimeout(() => {
        this._reconnectTimer = null;
        this._runGuestReconnect().catch(() => {});
      }, waitMs);
    }

    _giveUpGuestReconnect() {
      this._reconnecting = false;
      clearTimeout(this._reconnectTimer);
      this._reconnectTimer = null;
      this._stopJoinRetry();
      this._endClients();
      this._stopHeartbeat();
      const message = "自动重连失败：说书人主机可能已离开，或网络仍不可用。请刷新页面后重试。";
      this._notifyStatus("disconnected", { message });
      this._error(new Error(message));
      this._closeLocal();
    }

    async _runGuestReconnect() {
      if (!this._reconnecting || !this.started || this.mode !== "guest" ||
          this.readyState !== 1 || this._destroyed) return;
      this._guestReconnectAttempt += 1;
      const attempt = this._guestReconnectAttempt;
      this._resetGuestLink();
      const gen = this._guestGen;
      this._notifyStatus("reconnecting", { attempt, message: "连接中断，正在自动重连…" });
      try {
        const connecting = connectMqtt(
          this.topic,
          (msg) => {
            if (gen === this._guestGen && this._reconnecting) this._dispatchSignal(msg, "guest");
          },
          (client) => {
            if (gen !== this._guestGen || !this._reconnecting) {
              try { client.end(true); } catch (e) { /* ignore */ }
              return;
            }
            this.clients.push(client);
            if (!this.client) this.client = client;
            this._announceJoin();
          }
        );
        this._sigCancel = connecting.cancel;
        await connecting;
      } catch (e) {
        if (gen !== this._guestGen || !this._reconnecting) return;
        this._resetGuestLink();
        this._scheduleGuestReconnect(RECONNECT_BACKOFF[Math.min(attempt - 1, RECONNECT_BACKOFF.length - 1)]);
        return;
      }
      if (gen !== this._guestGen || !this._reconnecting) return;
      this._announceJoin();
      this.joinHeartbeat = setInterval(() => {
        if (gen === this._guestGen && this._reconnecting) this._announceJoin();
      }, 2500);
      const remain = Math.max(1, this._guestReconnectUntil - Date.now());
      this.joinTimer = setTimeout(() => {
        if (gen !== this._guestGen || !this._reconnecting) return;
        this._resetGuestLink();
        this._scheduleGuestReconnect(RECONNECT_BACKOFF[Math.min(attempt - 1, RECONNECT_BACKOFF.length - 1)]);
      }, Math.min(15000, remain));
    }

    _kickGuestReconnect() {
      if (!this._reconnecting || Date.now() >= this._guestReconnectUntil) return;
      if (!this._reconnectTimer) return;
      clearTimeout(this._reconnectTimer);
      this._reconnectTimer = null;
      this._runGuestReconnect().catch(() => {});
    }

    _checkAfterResume() {
      if (document.visibilityState === "hidden" || this.readyState !== 1 || this._destroyed) return;
      if (this.mode !== "host" && this.mode !== "guest") return;
      if (this._reconnecting) {
        this._kickGuestReconnect();
        return;
      }
      if (this.mode === "host") {
        // Mobile browsers throttle timers while the host phone is locked. Do
        // not evict everyone for "missing" heartbeats before sending a fresh
        // ping after returning to the foreground.
        const now = Date.now();
        for (const peer of this.peers.values()) {
          if (peer.dc && peer.dc.readyState === "open") peer.lastPong = now;
        }
        this._ensureHeartbeat();
        this._heartbeatTick();
        return;
      }
      if (!this.started) return;
      const dc = this.data;
      if (!dc || dc.readyState !== "open") {
        // Do not disturb a fresh initial join that has not negotiated yet.
        if (this.guestPc) this._beginGuestReconnect("连接已中断");
        return;
      }
      this._sendControl(dc, { type: "__p2p:ping", ts: Date.now() });
      clearTimeout(this._visibilityTimer);
      this._visibilityTimer = setTimeout(() => {
        if (this.mode !== "guest" || this.readyState !== 1 || this._reconnecting) return;
        if (!this.data || this.data.readyState !== "open" ||
            Date.now() - (this._lastPong || 0) > HEARTBEAT_TIMEOUT) {
          this._beginGuestReconnect("休眠后连接已失效");
        }
      }, 1200);
    }

    _deliverData(dc, raw) {
      if (!dc || dc.readyState !== "open") return false;
      try { dc.send(raw); return true; } catch (e) { return false; }
    }

    _afterGuestDataOpen(pc, dc, gen) {
      if (gen !== this._guestGen || this.guestPc !== pc || this.data !== dc || this._destroyed) return;
      this._stopJoinRetry();
      // Gameplay/chat run entirely on the WebRTC data channel; once it is open
      // the guest no longer needs public MQTT connections.
      this._endClients();
      this._lastPong = Date.now();
      const wasReconnect = this._reconnecting;
      const attempt = this._guestReconnectAttempt;
      this._reconnecting = false;
      clearTimeout(this._reconnectTimer);
      clearTimeout(this._visibilityTimer);
      this._reconnectTimer = null;
      this._visibilityTimer = null;
      const resumeRaw = this._guestToken ? JSON.stringify({ type: "session:resume", token: this._guestToken }) : null;
      if (wasReconnect) {
        this._notifyStatus("connected", { message: "已重新连接房间。", attempt });
      }
      this._ensureHeartbeat();
      let queued = this.pending.splice(0);
      if (resumeRaw) {
        // Reclaim the same seat before replaying anything else.
        this._deliverData(dc, resumeRaw);
        queued = queued.filter((raw) => {
          try { return JSON.parse(String(raw)).type !== "session:resume"; } catch (e) { return true; }
        });
      }
      for (const item of queued) this._deliverData(dc, item);
      this._heartbeatTick();
    }

    _stopJoinRetry() {
      if (this.joinHeartbeat) {
        clearInterval(this.joinHeartbeat);
        this.joinHeartbeat = null;
      }
      if (this.joinTimer) {
        clearTimeout(this.joinTimer);
        this.joinTimer = null;
      }
    }

    _endClients() {
      if (this._sigCancel) {
        try { this._sigCancel(); } catch (e) { /* ignore */ }
        this._sigCancel = null;
      }
      for (const client of this.clients.slice()) {
        try { client.end(true); } catch (e) { /* ignore */ }
      }
      this.clients = [];
      this.client = null;
    }

    /* A failed join/create must not leave `started` stuck at true: the user
       should be able to press the button again without reloading the page. */
    _resetAttempt() {
      this._reconnecting = false;
      clearTimeout(this._reconnectTimer);
      clearTimeout(this._visibilityTimer);
      this._reconnectTimer = null;
      this._visibilityTimer = null;
      this._guestReconnectAttempt = 0;
      this._guestReconnectUntil = 0;
      this._stopHeartbeat();
      this._stopJoinRetry();
      this._endClients();
      const oldGuestPc = this.guestPc;
      const oldData = this.data;
      this.guestPc = null;
      this.data = null;
      const oldPeers = Array.from(this.peers.values());
      this.peers.clear();
      this.server = null;
      this.localConn = null;
      this.connections = new Set();
      if (oldData) {
        oldData.onopen = null;
        oldData.onmessage = null;
        oldData.onclose = null;
        oldData.onerror = null;
        try { if (oldData.readyState !== "closed") oldData.close(); } catch (e) { /* ignore */ }
      }
      if (oldGuestPc) {
        oldGuestPc.ondatachannel = null;
        oldGuestPc.onicecandidate = null;
        oldGuestPc.onconnectionstatechange = null;
        try { oldGuestPc.close(); } catch (e) { /* ignore */ }
      }
      for (const peer of oldPeers) {
        this._cleanupPeer(peer);
      }
      this.pending = [];
      this.started = false;
      this.mode = null;
      this.code = null;
      this.topic = null;
      this.guestId = null;
      this.hostId = null;
      this._guestToken = null;
      this._lastPong = 0;
      this._guestGen += 1;
      this._seenSignals.clear();
      this.pendingGuestIce = [];
    }

    _announceJoin() {
      if (this.mode !== "guest" || !this.guestId || this.readyState !== 1) return;
      if (this.data && this.data.readyState === "open") return;
      this._publish({ type: "join", from: this.guestId });
    }

    close() {
      if (this._destroyed) return;
      this._destroyed = true;
      this._reconnecting = false;
      clearTimeout(this._reconnectTimer);
      clearTimeout(this._visibilityTimer);
      this._reconnectTimer = null;
      this._visibilityTimer = null;
      document.removeEventListener("visibilitychange", this._onWake);
      window.removeEventListener("online", this._onWake);
      this._stopHeartbeat();
      this._stopJoinRetry();
      const oldPeers = Array.from(this.peers.values());
      this.peers.clear();
      for (const peer of oldPeers) {
        this._cleanupPeer(peer);
      }
      this._guestGen += 1;
      if (this.guestPc) {
        const pc = this.guestPc;
        pc.ondatachannel = null;
        pc.onicecandidate = null;
        pc.onconnectionstatechange = null;
        try { pc.close(); } catch (e) { /* ignore */ }
      }
      this.guestPc = null;
      this.data = null;
      this._endClients();
      if (this.server && this.localConn) {
        try { this.server.onClose(this.localConn); } catch (e) { /* ignore */ }
      }
      this._closeLocal();
    }

    send(raw) {
      if (this.readyState !== 1) return;
      let msg;
      try { msg = JSON.parse(String(raw)); } catch (e) { return; }
      if (msg.type === "room:create") return this.startHost(raw);
      if (msg.type === "room:join") return this.startGuest(msg.code, raw);
      if (msg.type === "session:resume") {
        // Recovery already queued/replayed the saved session before the fresh
        // data channel could deliver the server's `hello`. Online answers that
        // hello with another session:resume; never let it restart a live
        // transport (which would rotate guestId and build a duplicate room
        // handshake while the recovered channel is already in use).
        if (this.started && (this.mode === "guest" || this.mode === "host")) return;
        return this.resume(raw);
      }

      if (this.mode === "host") {
        if (this.server && this.localConn) this.server.onMessage(raw, this.localConn);
        return;
      }
      if (this.mode === "guest") {
        if (this._reconnecting) return;
        if (this.data && this.data.readyState === "open") this.data.send(raw);
        else this.pending.push(raw);
      }
    }

    async startHost(raw) {
      return this._startHostFlow(raw, { resume: false });
    }

    async _startHostFlow(raw, options = {}) {
      if (this.started) return;
      this.started = true;
      this.mode = "host";
      const resume = !!options.resume;
      let code = options.code || null;
      if (resume) {
        if (!code || !localStorage.getItem(`botc_p2p_${code}_state`)) {
          this._error(new Error("找不到这台设备上保存的房间，请重新创建房间。"));
          this._resetAttempt();
          return;
        }
        this._notifyStatus("connecting", { message: "正在恢复说书人房间…", resume: true });
      } else {
        code = randomCode();
        // Never reuse a code that already has a saved game on this device.
        for (let i = 0; i < 8 && localStorage.getItem(`botc_p2p_${code}_state`); i += 1) code = randomCode();
      }
      this.code = code;
      this.hostId = "h_" + randomId();
      this.topic = TOPIC_PREFIX + code;
      localStorage.setItem(ROOM_KEY, code);
      localStorage.setItem(HOST_KEY, "1");
      this.clients = [];
      try {
        const connecting = connectMqtt(
          this.topic,
          (msg) => { if (!this._destroyed) this._dispatchSignal(msg, "host"); },
          (client) => {
            if (this._destroyed || this.mode !== "host") {
              try { client.end(true); } catch (e) { /* ignore */ }
              return;
            }
            this.clients.push(client);
            if (!this.client) this.client = client;
          }
        );
        this._sigCancel = connecting.cancel;
        await connecting;
        if (this._destroyed || this.readyState !== 1) return;
        const server = await createHostServer(code);
        if (this._destroyed || this.readyState !== 1) return;
        this.server = server;
        this.connections = server._p2pConnections;
        const localConn = new Conn(
          (data) => delay(() => this._receive(data), 0),
          () => this._closeLocal()
        );
        this.localConn = localConn;
        this.connections.add(localConn);
        server.onConnect(localConn);
        await server.onMessage(raw, localConn);
        if (resume) {
          // Let the queued local reply (session or an error) reach online first.
          await new Promise((resolve) => setTimeout(resolve, 0));
          if (this._destroyed || this.readyState !== 1) return;
          if (!localConn.state || !localConn.state.userId) {
            this._resetAttempt();
            return;
          }
          this._notifyStatus("connected", { message: "房间已恢复，等待玩家自动重连。", resume: true });
        } else {
          this._notifyStatus("connected", { message: "房间已创建。", fresh: true });
        }
      } catch (e) {
        this._error(e);
        this._resetAttempt();
      }
    }

    async onHostSignal(msg) {
      if (!msg || !msg.from || msg.from === this.hostId) return;
      if (msg.type === "join") {
        await this.createHostPeer(msg.from);
      } else if (msg.type === "answer") {
        const peer = this.peers.get(msg.from);
        if (peer) {
          try {
            await peer.pc.setRemoteDescription(msg.sdp);
            const queued = peer.pendingIce.splice(0);
            for (const candidate of queued) {
              await peer.pc.addIceCandidate(candidate).catch(() => {});
            }
          } catch (e) { /* ignore stale answers */ }
        }
      } else if (msg.type === "ice") {
        const peer = this.peers.get(msg.from);
        if (peer && msg.candidate) {
          if (!peer.pc.remoteDescription || !peer.pc.remoteDescription.type) {
            peer.pendingIce.push(msg.candidate);
          } else {
            await peer.pc.addIceCandidate(msg.candidate).catch(() => {});
          }
        }
      }
    }

    async createHostPeer(guestId) {
      const existing = this.peers.get(guestId);
      if (existing) {
        const dcState = existing.dc && existing.dc.readyState;
        const pcState = existing.pc && existing.pc.connectionState;
        const stale = !existing.pc || ["failed", "closed", "disconnected"].includes(pcState) ||
          dcState === "closed" || dcState === "closing" ||
          Date.now() - (existing.lastPong || existing.createdAt || 0) > HEARTBEAT_TIMEOUT;
        if (stale) this._dropHostPeer(guestId, existing, true);
      }
      const live = this.peers.get(guestId);
      if (live) {
        // The guest re-announces its join on every broker while connecting.
        // If its first offer was missed, repeat the pending offer on all
        // currently connected brokers (new `_sig`, so it is delivered again).
        try {
          if (live.pc && live.pc.localDescription && live.pc.signalingState === "have-local-offer") {
            this._publish({ type: "offer", from: this.hostId, to: guestId, sdp: live.pc.localDescription });
          }
        } catch (e) { /* ignore */ }
        return;
      }
      let peer = null;
      try {
        const pc = new RTCPeerConnection(ICE);
        const dc = pc.createDataChannel("botc", { ordered: true });
        const queue = [];
        const conn = new Conn(
          (data) => {
            if (dc.readyState === "open") {
              try { dc.send(data); } catch (e) { /* reconnect will recover */ }
            } else if (dc.readyState === "connecting") {
              queue.push(data);
            }
          },
          () => dc.close()
        );
        peer = { pc, dc, conn, pendingIce: [], lastPong: 0, createdAt: Date.now(), closed: false };
        this.peers.set(guestId, peer);
        this.connections.add(conn);
        dc.onopen = () => {
          if (this.peers.get(guestId) !== peer) return;
          peer.lastPong = Date.now();
          if (this.server) this.server.onConnect(conn);
          const queued = queue.splice(0);
          for (const item of queued) {
            try { dc.send(item); } catch (e) { /* ignore */ }
          }
          this._ensureHeartbeat();
          this._heartbeatTick();
        };
        dc.onmessage = (e) => {
          if (this.peers.get(guestId) !== peer) return;
          if (this._handleControl(e.data, peer)) return;
          if (this.server) {
            try { this.server.onMessage(e.data, conn); } catch (err) { /* ignore */ }
          }
        };
        dc.onclose = () => {
          this._dropHostPeer(guestId, peer, true);
        };
        dc.onerror = () => {
          this._dropHostPeer(guestId, peer, true);
        };
        pc.onconnectionstatechange = () => {
          if (this.peers.get(guestId) !== peer) return;
          const state = pc.connectionState;
          if (state === "failed" || state === "closed") {
            this._dropHostPeer(guestId, peer, true);
          } else if (state === "disconnected") {
            setTimeout(() => {
              if (this.peers.get(guestId) === peer &&
                  ["disconnected", "failed", "closed"].includes(pc.connectionState)) {
                this._dropHostPeer(guestId, peer, true);
              }
            }, 6000);
          }
        };
        pc.onicecandidate = (e) => {
          if (e.candidate && this.peers.get(guestId) === peer) {
            this._publish({ type: "ice", from: this.hostId, to: guestId, candidate: e.candidate });
          }
        };
        await pc.setLocalDescription(await pc.createOffer());
        if (this.peers.get(guestId) !== peer) return;
        this._publish({ type: "offer", from: this.hostId, to: guestId, sdp: pc.localDescription });
      } catch (e) {
        if (peer) this._dropHostPeer(guestId, peer, false);
        this._error(e);
      }
    }

    async startGuest(code, raw) {
      if (this.started) return;
      this.started = true;
      this.mode = "guest";
      this._reconnecting = false;
      clearTimeout(this._reconnectTimer);
      clearTimeout(this._visibilityTimer);
      this._reconnectTimer = null;
      this._visibilityTimer = null;
      this._guestToken = null;
      this._lastPong = 0;
      this.code = code;
      this.guestId = "g_" + randomId();
      this.topic = TOPIC_PREFIX + code;
      this.pending.push(raw);
      localStorage.setItem(ROOM_KEY, code);
      localStorage.removeItem(HOST_KEY);
      this.clients = [];
      try {
        const connecting = connectMqtt(
          this.topic,
          (msg) => this._dispatchSignal(msg, "guest"),
          (client) => {
            // The channel may already be open (and signaling closed) by the
            // time a slow broker finally answers: release that late client.
            if (this.mode === "guest" && this.data && this.data.readyState === "open") {
              try { client.end(true); } catch (e) { /* ignore */ }
              return;
            }
            this.clients.push(client);
            if (!this.client) this.client = client;
            this._announceJoin();
          }
        );
        this._sigCancel = connecting.cancel;
        await connecting;
      } catch (e) {
        this._error(e);
        this._resetAttempt();
        return;
      }
      if (this.readyState !== 1 || this.data) return;
      // Connecting to signaling has its own (SIG_CONNECT_DEADLINE) budget. Once
      // at least one broker is live, the player gets a fresh 18 seconds to be
      // discovered by the host, even if the broker took a while to answer.
      const joinDeadline = Date.now() + 18000;
      if (Date.now() >= joinDeadline) {
        this._error(new Error("房主没有响应。请确认房间码和说书人主机是否在线，然后重新点击加入。"));
        this._resetAttempt();
        return;
      }
      this._announceJoin();
      // Keep knocking on every live broker until the host answers: a broker
      // connection that was not yet subscribed when the first join was sent
      // would otherwise never see that join.
      this.joinHeartbeat = setInterval(() => this._announceJoin(), 2500);
      this.joinTimer = setTimeout(() => {
        if (this.readyState !== 1) return;
        if (this.data && this.data.readyState === "open") return;
        this._error(new Error("房主没有响应。请确认房间码和说书人主机是否在线，然后重新点击加入。"));
        this._resetAttempt();
      }, Math.max(0, joinDeadline - Date.now()));
    }

    async onGuestSignal(msg) {
      if (!msg || msg.to !== this.guestId) return;
      if (msg.type === "offer") {
        await this.acceptOffer(msg);
      } else if (msg.type === "ice" && this.guestPc) {
        if (!this.guestPc.remoteDescription || !this.guestPc.remoteDescription.type) {
          this.pendingGuestIce.push({ pc: this.guestPc, candidate: msg.candidate });
        } else {
          await this.guestPc.addIceCandidate(msg.candidate).catch(() => {});
        }
      }
    }

    async acceptOffer(msg) {
      let gen = this._guestGen;
      try {
        // The host repeats a pending offer when it hears the join heartbeat,
        // and every broker delivers its own copy. Accept only the first while
        // a live negotiation already exists for this guest.
        const state = this.guestPc && this.guestPc.connectionState;
        if (this.guestPc && state !== "failed" && state !== "closed") return;
        this._stopJoinRetry();
        if (this._visibilityTimer) {
          clearTimeout(this._visibilityTimer);
          this._visibilityTimer = null;
        }
        this.pendingGuestIce = [];
        gen = this._guestGen;
        const pc = new RTCPeerConnection(ICE);
        this.guestPc = pc;
        pc.ondatachannel = (event) => {
          if (gen !== this._guestGen || this.guestPc !== pc || this._destroyed) return;
          const dc = event.channel;
          this.data = dc;
          dc.onopen = () => {
            if (gen !== this._guestGen || this.guestPc !== pc || this.data !== dc) return;
            this._afterGuestDataOpen(pc, dc, gen);
          };
          dc.onmessage = (e) => {
            if (gen === this._guestGen && this.guestPc === pc && this.data === dc) this._receive(e.data);
          };
          dc.onclose = () => {
            if (gen === this._guestGen && this.guestPc === pc) this._beginGuestReconnect("数据通道已关闭");
          };
          dc.onerror = () => {
            if (gen === this._guestGen && this.guestPc === pc) this._beginGuestReconnect("数据通道错误");
          };
        };
        pc.onconnectionstatechange = () => {
          if (gen !== this._guestGen || this.guestPc !== pc) return;
          if (pc.connectionState === "failed" || pc.connectionState === "closed") {
            this._beginGuestReconnect("WebRTC 连接失败");
          }
        };
        pc.onicecandidate = (e) => {
          if (e.candidate && gen === this._guestGen && this.guestPc === pc) {
            this._publish({ type: "ice", from: this.guestId, to: msg.from, candidate: e.candidate });
          }
        };
        await pc.setRemoteDescription(msg.sdp);
        if (gen !== this._guestGen || this.guestPc !== pc) return;
        const queued = this.pendingGuestIce.filter((item) => item.pc === pc);
        this.pendingGuestIce = [];
        for (const item of queued) {
          await pc.addIceCandidate(item.candidate).catch(() => {});
        }
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        if (gen !== this._guestGen || this.guestPc !== pc) return;
        this._publish({ type: "answer", from: this.guestId, to: msg.from, sdp: pc.localDescription });
      } catch (e) {
        if (gen !== this._guestGen) return;
        this._error(e);
        this._resetGuestLink();
        if (this._reconnecting) {
          this._scheduleGuestReconnect(1500);
        } else {
          this._resetAttempt();
        }
      }
    }

    async resume(raw) {
      if (this.started) return;
      if (localStorage.getItem(HOST_KEY) === "1") {
        const code = localStorage.getItem(ROOM_KEY);
        if (!code) {
          this._error(new Error("找不到这台设备上保存的房间，请重新创建房间。"));
          return;
        }
        this.started = false;
        this._guestToken = null;
        await this._startHostFlow(raw, { resume: true, code });
        return;
      }
      const code = localStorage.getItem(ROOM_KEY);
      if (!code) {
        this._error(new Error("找不到之前的房间，请重新加入。"));
        return;
      }
      this.started = false;
      this._guestToken = null;
      await this.startGuest(code, raw);
    }
  }

  window.P2PTransport = P2PTransport;
  window.__P2P_MODE__ = true;
})();
