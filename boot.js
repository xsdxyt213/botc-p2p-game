/* Static P2P transport: WebRTC data channels, public MQTT for signaling only. */
(function () {
  const ROOM_KEY = "botc_p2p_room";
  const HOST_KEY = "botc_p2p_host";
  const TOPIC_PREFIX = "botc-p2p-v1/";
  const BROKERS = [
    "wss://broker.emqx.io:8084/mqtt",
    "wss://broker.hivemq.com:8884/mqtt",
    "wss://test.mosquitto.org:8081/mqtt"
  ];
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

  function connectMqtt(topic, onMessage) {
    return new Promise((resolve, reject) => {
      let index = 0;
      let finished = false;

      const attempt = () => {
        if (finished) return;
        if (index >= BROKERS.length) {
          reject(new Error("信令服务器连接失败，请换网络重试。"));
          return;
        }
        const url = BROKERS[index++];
        let failed = false;
        const client = mqtt.connect(url, {
          clientId: "botc_" + randomId(),
          clean: true,
          reconnectPeriod: 0,
          connectTimeout: 8000
        });
        const timer = setTimeout(() => fail(), 9000);

        const fail = () => {
          if (failed || finished) return;
          failed = true;
          clearTimeout(timer);
          try { client.end(true); } catch (e) { /* ignore */ }
          attempt();
        };

        client.once("connect", () => {
          if (failed || finished) return;
          clearTimeout(timer);
          client.subscribe(topic, { qos: 0 }, (err) => {
            if (err) return fail();
            finished = true;
            resolve(client);
          });
        });
        client.on("message", (t, payload) => {
          try {
            onMessage(JSON.parse(payload.toString()));
          } catch (e) {
            /* ignore malformed */
          }
        });
        client.once("error", fail);
        client.once("close", () => {
          if (!finished) fail();
        });
      };
      attempt();
    });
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
      if (!this.client) return;
      try {
        this.client.publish(this.topic, JSON.stringify(msg), { qos: 0 });
      } catch (e) {
        /* ignore */
      }
    }

    close() {
      for (const peer of this.peers.values()) {
        try { peer.pc.close(); } catch (e) { /* ignore */ }
      }
      this.peers.clear();
      if (this.guestPc) {
        try { this.guestPc.close(); } catch (e) { /* ignore */ }
      }
      if (this.client) {
        try { this.client.end(true); } catch (e) { /* ignore */ }
      }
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
      try {
        const client = await connectMqtt(this.topic, (msg) => this.onHostSignal(msg));
        this.client = client;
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
      }
    }

    async onHostSignal(msg) {
      if (!msg || !msg.from || msg.from === this.hostId) return;
      if (msg.type === "join") {
        await this.createHostPeer(msg.from);
      } else if (msg.type === "answer") {
        const peer = this.peers.get(msg.from);
        if (peer) await peer.pc.setRemoteDescription(msg.sdp).catch(() => {});
      } else if (msg.type === "ice") {
        const peer = this.peers.get(msg.from);
        if (peer && msg.candidate) await peer.pc.addIceCandidate(msg.candidate).catch(() => {});
      }
    }

    async createHostPeer(guestId) {
      if (this.peers.has(guestId)) return;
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
        this.peers.set(guestId, { pc, conn });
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
      try {
        const client = await connectMqtt(this.topic, (msg) => this.onGuestSignal(msg));
        this.client = client;
        this._publish({ type: "join", from: this.guestId });
        this.joinTimer = setTimeout(() => {
          if (!this.data) this._error(new Error("房主没有响应，请确认房间码和说书人主机。"));
        }, 15000);
      } catch (e) {
        this._error(e);
      }
    }

    async onGuestSignal(msg) {
      if (!msg || msg.to !== this.guestId) return;
      if (msg.type === "offer") {
        await this.acceptOffer(msg);
      } else if (msg.type === "ice" && this.guestPc) {
        await this.guestPc.addIceCandidate(msg.candidate).catch(() => {});
      }
    }

    async acceptOffer(msg) {
      try {
        clearTimeout(this.joinTimer);
        const pc = new RTCPeerConnection(ICE);
        this.guestPc = pc;
        pc.ondatachannel = (event) => {
          const dc = event.channel;
          this.data = dc;
          dc.onopen = () => {
            const queued = this.pending.splice(0);
            for (const item of queued) dc.send(item);
          };
          dc.onmessage = (e) => this._receive(e.data);
          dc.onclose = () => this._closeLocal();
          dc.onerror = () => this._closeLocal();
        };
        pc.onicecandidate = (e) => {
          if (e.candidate) this._publish({ type: "ice", from: this.guestId, to: msg.from, candidate: e.candidate });
        };
        await pc.setRemoteDescription(msg.sdp);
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