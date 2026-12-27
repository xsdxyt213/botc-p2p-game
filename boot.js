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
      delay(() => {
        if (this.readyState !== 0) return;
        this.readyState = 1;
        if (this.onopen) this.onopen();
      }, 0);
    }

    _receive(raw) {
      if (this.readyState !== 1) return;
      if (this.onmessage) this.onmessage({ data: String(raw) });
    }

    _error(err) {
      const message = err && err.message ? err.message : "P2P 连接失败";
      if (this.onerror) this.onerror({ message });
      if (this.onmessage) this.onmessage({ data: JSON.stringify({ type: "error", message }) });
    }

    _closeLocal() {
      if (this.readyState === 3) return;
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
      this._stopJoinRetry();
      this._endClients();
      const oldGuestPc = this.guestPc;
      this.guestPc = null;
      this.data = null;
      const oldPeers = Array.from(this.peers.values());
      this.peers.clear();
      this.server = null;
      this.localConn = null;
      this.connections = new Set();
      if (oldGuestPc) {
        try { oldGuestPc.close(); } catch (e) { /* ignore */ }
      }
      for (const peer of oldPeers) {
        try { peer.pc.close(); } catch (e) { /* ignore */ }
      }
      this.pending = [];
      this.started = false;
      this.mode = null;
      this.code = null;
      this.topic = null;
      this.guestId = null;
      this.hostId = null;
      this._seenSignals.clear();
      this.pendingGuestIce = [];
    }

    _announceJoin() {
      if (this.mode !== "guest" || !this.guestId || this.readyState !== 1) return;
      if (this.data && this.data.readyState === "open") return;
      this._publish({ type: "join", from: this.guestId });
    }

    close() {
      this._stopJoinRetry();
      for (const peer of this.peers.values()) {
        try { peer.pc.close(); } catch (e) { /* ignore */ }
      }
      this.peers.clear();
      if (this.guestPc) {
        try { this.guestPc.close(); } catch (e) { /* ignore */ }
      }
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
      if (msg.type === "session:resume") return this.resume(raw);

      if (this.mode === "host") {
        if (this.server && this.localConn) this.server.onMessage(raw, this.localConn);
        return;
      }
      if (this.mode === "guest") {
        if (this.data && this.data.readyState === "open") this.data.send(raw);
        else this.pending.push(raw);
      }
    }

    async startHost(raw) {
      if (this.started) return;
      this.started = true;
      this.mode = "host";
      const code = randomCode();
      this.code = code;
      this.hostId = "h_" + randomId();
      this.topic = TOPIC_PREFIX + code;
      localStorage.setItem(ROOM_KEY, code);
      localStorage.setItem(HOST_KEY, "1");
      this.clients = [];
      try {
        const connecting = connectMqtt(
          this.topic,
          (msg) => this._dispatchSignal(msg, "host"),
          (client) => {
            this.clients.push(client);
            if (!this.client) this.client = client;
          }
        );
        this._sigCancel = connecting.cancel;
        await connecting;
        const server = await createHostServer(code);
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
        // The guest re-announces its join on every broker while connecting.
        // If its first offer was missed, repeat the pending offer on all
        // currently connected brokers (new `_sig`, so it is delivered again).
        try {
          if (existing.pc && existing.pc.localDescription && existing.pc.signalingState === "have-local-offer") {
            this._publish({ type: "offer", from: this.hostId, to: guestId, sdp: existing.pc.localDescription });
          }
        } catch (e) { /* ignore */ }
        return;
      }
      try {
        const pc = new RTCPeerConnection(ICE);
        const dc = pc.createDataChannel("botc", { ordered: true });
        const queue = [];
        const conn = new Conn(
          (data) => {
            if (dc.readyState === "open") dc.send(data);
            else queue.push(data);
          },
          () => dc.close()
        );
        this.peers.set(guestId, { pc, conn, pendingIce: [] });
        this.connections.add(conn);
        dc.onopen = () => {
          this.server.onConnect(conn);
          const queued = queue.splice(0);
          for (const item of queued) dc.send(item);
        };
        dc.onmessage = (e) => { if (this.server) this.server.onMessage(e.data, conn); };
        dc.onclose = () => {
          this.connections.delete(conn);
          if (this.server) this.server.onClose(conn);
          this.peers.delete(guestId);
        };
        pc.onicecandidate = (e) => {
          if (e.candidate) this._publish({ type: "ice", from: this.hostId, to: guestId, candidate: e.candidate });
        };
        await pc.setLocalDescription(await pc.createOffer());
        this._publish({ type: "offer", from: this.hostId, to: guestId, sdp: pc.localDescription });
      } catch (e) {
        this._error(e);
      }
    }

    async startGuest(code, raw) {
      if (this.started) return;
      this.started = true;
      this.mode = "guest";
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
      try {
        // The host repeats a pending offer when it hears the join heartbeat,
        // and every broker delivers its own copy. Accept only the first while
        // a live negotiation already exists for this guest.
        const state = this.guestPc && this.guestPc.connectionState;
        if (this.guestPc && state !== "failed" && state !== "closed") return;
        this._stopJoinRetry();
        this.pendingGuestIce = [];
        const pc = new RTCPeerConnection(ICE);
        this.guestPc = pc;
        pc.ondatachannel = (event) => {
          const dc = event.channel;
          this.data = dc;
          dc.onopen = () => {
            this._stopJoinRetry();
            // Gameplay/chat run entirely on the WebRTC data channel; once it
            // is open the guest no longer needs public MQTT connections.
            this._endClients();
            const queued = this.pending.splice(0);
            for (const item of queued) dc.send(item);
          };
          dc.onmessage = (e) => this._receive(e.data);
          dc.onclose = () => { if (this.guestPc === pc) this._closeLocal(); };
          dc.onerror = () => { if (this.guestPc === pc) this._closeLocal(); };
        };
        pc.onicecandidate = (e) => {
          if (e.candidate) this._publish({ type: "ice", from: this.guestId, to: msg.from, candidate: e.candidate });
        };
        await pc.setRemoteDescription(msg.sdp);
        const queued = this.pendingGuestIce.filter((item) => item.pc === pc);
        this.pendingGuestIce = [];
        for (const item of queued) {
          await pc.addIceCandidate(item.candidate).catch(() => {});
        }
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        this._publish({ type: "answer", from: this.guestId, to: msg.from, sdp: pc.localDescription });
      } catch (e) {
        this._error(e);
      }
    }

    async resume(raw) {
      if (localStorage.getItem(HOST_KEY) === "1") {
        this._error(new Error("说书人主机刷新/关闭后，这一局已结束。"));
        return;
      }
      const code = localStorage.getItem(ROOM_KEY);
      if (!code) {
        this._error(new Error("找不到之前的房间，请重新加入。"));
        return;
      }
      this.started = false;
      await this.startGuest(code, raw);
    }
  }

  window.P2PTransport = P2PTransport;
  window.__P2P_MODE__ = true;
})();
