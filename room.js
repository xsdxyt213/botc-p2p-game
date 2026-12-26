const D = window.BOTC_DATA;
const E = window.BOTC_ENGINE;
/* PartyKit room server: one Durable Object per game room. */

const MIN_PLAYERS = 5;
const MAX_PLAYERS = 12;

function uid(prefix, bytes = 8) {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  let out = "";
  for (let i = 0; i < bytes; i += 1) out += chars[Math.floor(Math.random() * chars.length)];
  return prefix + out;
}
function now() {
  return Date.now();
}
function clean(value, max = 20) {
  return String(value || "").replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, max);
}
function systemChat(state, text) {
  state.chat.push({ id: uid("m", 6), system: true, text, time: now() });
  if (state.chat.length > 120) state.chat.splice(0, state.chat.length - 120);
}
function allMembers(state) {
  return [state.st, ...state.players].filter(Boolean);
}
function getMember(state, id) {
  if (state.st && state.st.id === id) return state.st;
  return state.players.find((p) => p.id === id) || null;
}
function getRoomPlayer(state, id) {
  return state.players.find((p) => p.id === id) || null;
}
function byEngine(state, engineId) {
  return state.players.find((p) => p.engineId === engineId) || null;
}
function enginePlayer(state, roomPlayer) {
  if (!state.game || !roomPlayer || !roomPlayer.engineId) return null;
  return E.getPlayer(state.game, roomPlayer.engineId);
}
function publicPlayers(state) {
  return state.players.slice().sort((a, b) => a.seat - b.seat).map((rp) => {
    const ep = enginePlayer(state, rp);
    const out = {
      id: rp.id,
      engineId: rp.engineId,
      name: rp.name,
      seat: rp.seat,
      ready: rp.ready,
      connected: rp.connected,
      voice: !!rp.voice,
      muted: !!rp.muted,
      roleConfirmed: rp.roleConfirmed,
      alive: ep ? ep.alive : true,
      ghostVote: ep ? ep.ghostVote : true
    };
    if (state.phase === "ended" && ep) {
      out.roleId = ep.roleId;
      out.roleName = E.roleName(ep.roleId);
      out.team = E.roleTeam(ep.roleId);
    }
    return out;
  });
}
function nominationInfo(state, nomination) {
  if (!nomination) return null;
  const nominator = byEngine(state, nomination.nominatorId);
  const nominee = byEngine(state, nomination.nomineeId);
  return {
    id: nomination.id,
    nominatorName: nominator ? nominator.name : "?",
    nomineeName: nominee ? nominee.name : "?",
    yesCount: nomination.yesCount || 0,
    threshold: nomination.threshold || 0,
    passed: !!nomination.passed
  };
}
function voteStatus(state) {
  const day = state.dayState;
  if (!day) return null;
  return {
    open: !!day.voteOpen,
    votedCount: Object.keys(day.votes || {}).length,
    voterCount: state.game ? E.getVoters(state.game).length : 0,
    nomination: nominationInfo(state, day.currentNomination),
    result: day.voteResult || null
  };
}
function stSnapshot(state) {
  const game = state.game;
  if (!game) return null;
  const grimoire = E.getStGrimoire(game);
  grimoire.entries = grimoire.entries.map((e) => {
    const rp = byEngine(state, e.id);
    return { ...e, connected: rp ? rp.connected : false, playerId: rp ? rp.id : null };
  });
  const step = state.phase === "night" ? E.currentNightStep(game) : null;
  let pending = null;
  if (state.nightState && state.nightState.pendingST) {
    const p = state.nightState.pendingST;
    pending = {
      type: p.type,
      mayorId: p.mayorId || null,
      mayorName: p.mayorId ? (byEngine(state, p.mayorId)?.name || "?") : null,
      candidates: (p.candidates || []).map((id) => ({ id, name: byEngine(state, id)?.name || "?" }))
    };
  }
  return {
    grimoire: grimoire.entries,
    currentStep: step ? {
      roleId: step.roleId,
      roleName: E.roleName(step.roleId),
      playerName: byEngine(state, step.playerId)?.name || "?",
      playerId: step.playerId,
      mode: step.mode
    } : null,
    nightState: { status: state.nightState?.status || null, pending },
    dayState: state.dayState ? {
      nominationsOpen: state.dayState.nominationsOpen,
      voteOpen: state.dayState.voteOpen,
      votes: state.dayState.votes,
      voteResult: state.dayState.voteResult,
      resolved: state.dayState.resolved,
      execution: state.dayState.execution,
      deaths: state.dayState.deaths
    } : null,
    logs: game.logs.slice(-100),
    nominations: game.nominations.map((n) => nominationInfo(state, n)),
    bluffs: game.bluffs.map((id) => E.roleName(id)),
    redHerring: game.redHerringId ? (byEngine(state, game.redHerringId)?.name || "?") : null
  };
}
function buildPrompt(state, member) {
  const game = state.game;
  if (!game) return null;
  const isSt = !!member.isSt;
  if (state.phase === "reveal") {
    if (isSt) return { kind: "stReveal" };
    const rp = getRoomPlayer(state, member.id);
    if (rp && !rp.roleConfirmed) return { kind: "roleReveal" };
    return null;
  }
  if (state.phase === "night") {
    if (isSt) {
      if (state.nightState?.pendingST) {
        const p = state.nightState.pendingST;
        return {
          kind: "stDecision",
          type: p.type,
          mayorId: p.mayorId || null,
          mayorName: p.mayorId ? (byEngine(state, p.mayorId)?.name || "?") : null,
          candidates: (p.candidates || []).map((id) => ({ id, name: byEngine(state, id)?.name || "?" }))
        };
      }
      const step = E.currentNightStep(game);
      return {
        kind: "stNight",
        status: state.nightState?.status || null,
        step: step ? {
          roleId: step.roleId,
          roleName: E.roleName(step.roleId),
          playerName: byEngine(state, step.playerId)?.name || "?",
          mode: step.mode
        } : null
      };
    }
    const rp = getRoomPlayer(state, member.id);
    if (!rp || !rp.engineId) return { kind: "nightWait" };
    const step = E.currentNightStep(game);
    if (step && step.playerId === rp.engineId) {
      if (state.nightState?.status === "acting") {
        return {
          kind: "nightAction",
          step: {
            roleId: step.roleId,
            roleName: E.roleName(step.roleId),
            mode: step.mode,
            ability: D.ROLES[step.roleId]?.ability || ""
          }
        };
      }
      if (state.nightState?.status === "resolved" && state.nightState.resultFor === rp.engineId) {
        return { kind: "nightResult", display: state.nightState.result };
      }
    }
    return { kind: "nightWait" };
  }
  if (state.phase === "day") {
    if (isSt) return { kind: "stDay" };
    const rp = getRoomPlayer(state, member.id);
    if (!rp || !rp.engineId) return { kind: "day" };
    const day = state.dayState;
    if (day?.voteOpen && !day.votes[rp.engineId] && E.getVoters(game).some((p) => p.id === rp.engineId)) {
      return { kind: "vote", nomination: nominationInfo(state, day.currentNomination) };
    }
    return { kind: "day" };
  }
  if (state.phase === "ended") return { kind: "gameOver" };
  return null;
}
function snapshotFor(state, member) {
  const game = state.game;
  const isSt = !!member.isSt;
  const rp = isSt ? null : getRoomPlayer(state, member.id);
  const ep = rp ? enginePlayer(state, rp) : null;
  const you = {
    id: member.id,
    name: member.name,
    isSt,
    seat: rp ? rp.seat : null,
    ready: rp ? rp.ready : null,
    roleConfirmed: rp ? rp.roleConfirmed : null
  };
  if (rp && game && ep) {
    const reveal = E.getRevealInfo(game, ep);
    you.roleId = reveal.roleId;
    you.roleName = reveal.role.name;
    you.roleEnglish = reveal.role.en;
    you.team = reveal.team;
    you.roleType = reveal.role.type;
    you.ability = reveal.role.ability;
    you.alive = ep.alive;
    you.ghostVote = ep.ghostVote;
    you.teammates = reveal.teammates.map((p) => ({ name: p.name, type: E.roleType(p.roleId) === "demon" ? "demon" : "minion" }));
    you.bluffs = reveal.bluffs.map((b) => ({ name: b.name }));
  }
  const roomState = {
    code: state.code,
    phase: state.phase,
    stName: state.st?.name || "说书人",
    stConnected: !!state.st?.connected,
    playerCount: state.players.length,
    minPlayers: MIN_PLAYERS,
    maxPlayers: MAX_PLAYERS,
    readyCount: state.players.filter((p) => p.ready).length,
    roleConfirmedCount: state.players.filter((p) => p.roleConfirmed).length,
    allConfirmed: state.players.length > 0 && state.players.every((p) => p.roleConfirmed),
    canStart: isSt && state.phase === "lobby" && state.players.length >= MIN_PLAYERS && state.players.length <= MAX_PLAYERS && state.players.every((p) => p.ready && p.connected),
    members: allMembers(state).map((m) => ({ id: m.id, name: m.name, isSt: !!m.isSt, connected: !!m.connected, voice: !!m.voice, muted: !!m.muted })),
    players: publicPlayers(state)
  };
  let gameState = null;
  if (game) {
    const step = E.currentNightStep(game);
    const day = state.dayState;
    gameState = {
      phase: game.phase,
      night: game.night,
      day: game.day,
      winner: game.winner,
      endReason: game.endReason,
      aliveCount: E.alivePlayers(game).length,
      total: game.players.length,
      nightProgress: { current: game.nightSteps.length ? game.nightStepIndex + 1 : 0, total: game.nightSteps.length },
      yourTurn: !!rp && !!step && step.playerId === rp.engineId && state.nightState?.status === "acting",
      nominationsOpen: !!day?.nominationsOpen,
      voteOpen: !!day?.voteOpen,
      voteStatus: voteStatus(state),
      dayResolved: !!day?.resolved,
      execution: day?.execution || null,
      deaths: day?.deaths || [],
      roleConfirmed: rp ? rp.roleConfirmed : null,
      canNominate: !!rp && !!ep && ep.alive && state.phase === "day" && !!day?.nominationsOpen && !day?.voteOpen && !day?.resolved && !game.nominatedToday.includes(ep.id),
      canVote: !!rp && !!ep && !!day?.voteOpen && E.getVoters(game).some((p) => p.id === ep.id) && !day.votes[ep.id],
      voted: !!(rp && ep && day?.votes && day.votes[ep.id]),
      nominatedToday: game.nominatedToday.slice(),
      nomineesToday: game.nomineesToday.slice()
    };
  }
  return {
    type: "snapshot",
    room: roomState,
    you,
    game: gameState,
    st: isSt ? stSnapshot(state) : null,
    prompt: buildPrompt(state, member),
    chat: state.chat.slice(-80),
    serverTime: now()
  };
}

class RoomServer {
  constructor(room) {
    this.room = room;
    this.state = null;
  }

  async onStart() {
    const saved = await this.room.storage.get("state");
    if (saved) {
      this.state = saved;
      this.state.code = this.room.id;
      for (const m of allMembers(this.state)) {
        m.conn = null;
        m.connected = false;
        m.voice = false;
        m.muted = false;
      }
    } else {
      this.state = {
        code: this.room.id,
        createdAt: now(),
        st: null,
        players: [],
        phase: "lobby",
        game: null,
        chat: [],
        nightState: null,
        dayState: null
      };
    }
  }

  async persist() {
    if (!this.state) return;
    const serial = JSON.parse(JSON.stringify(this.state, (key, value) => key === "conn" ? undefined : value));
    await this.room.storage.put("state", serial);
  }

  send(conn, msg) {
    try { conn.send(JSON.stringify(msg)); } catch (e) { /* ignore */ }
  }

  sendError(conn, message) {
    this.send(conn, { type: "error", message });
  }

  attach(conn, member) {
    if (member.conn && member.conn !== conn) {
      try { member.conn.close(); } catch (e) { /* ignore */ }
    }
    member.conn = conn;
    member.connected = true;
    conn.setState({ userId: member.id, isSt: !!member.isSt, token: member.token });
  }

  broadcast() {
    for (const conn of this.room.getConnections()) {
      const uid = conn.state?.userId;
      if (!uid) continue;
      const member = getMember(this.state, uid);
      if (member) this.send(conn, snapshotFor(this.state, member));
    }
    this.persist().catch(() => {});
  }

  async onConnect(conn) {
    this.send(conn, { type: "hello", message: "connected" });
  }

  async onClose(conn) {
    const uid = conn.state?.userId;
    if (!uid) return;
    const member = getMember(this.state, uid);
    if (!member || member.conn !== conn) return;
    member.connected = false;
    member.conn = null;
    member.voice = false;
    member.muted = false;
    systemChat(this.state, `${member.name} 掉线了。`);
    this.broadcast();
  }

  async onError(conn, error) {
    console.error("room error", error);
  }

  async onMessage(raw, sender) {
    let msg;
    try { msg = JSON.parse(String(raw)); } catch (e) { return this.sendError(sender, "消息格式错误。"); }
    if (!msg || typeof msg.type !== "string") return;
    try {
      await this.handleMessage(sender, msg);
    } catch (e) {
      console.error("message error", e);
      this.sendError(sender, "服务器处理失败：" + (e.message || "unknown"));
    }
  }

  async handleMessage(sender, msg) {
    const type = msg.type;

    if (type === "session:resume") {
      const token = clean(msg.token, 80);
      const member = allMembers(this.state).find((m) => m.token === token);
      if (!member) return this.sendError(sender, "会话已失效，请重新加入房间。");
      this.attach(sender, member);
      this.send(sender, { type: "session", token: member.token, userId: member.id, isSt: !!member.isSt, roomCode: this.state.code });
      this.broadcast();
      return;
    }

    if (type === "room:create") {
      if (this.state.st) return this.sendError(sender, "这个房间已经有说书人了。");
      const name = clean(msg.name, 16) || "说书人";
      const st = {
        id: uid("st"), name, token: uid("tk", 12), isSt: true, connected: true, voice: false, muted: false, conn: null
      };
      this.state.st = st;
      this.attach(sender, st);
      systemChat(this.state, `房间 ${this.state.code} 已创建。把房间码发给玩家。`);
      this.send(sender, { type: "session", token: st.token, userId: st.id, isSt: true, roomCode: this.state.code });
      this.broadcast();
      return;
    }

    if (type === "room:join") {
      if (!this.state.st) return this.sendError(sender, "房间不存在，请先让说书人创建。");
      if (this.state.phase !== "lobby") return this.sendError(sender, "游戏已经开始，无法加入。");
      if (this.state.players.length >= MAX_PLAYERS) return this.sendError(sender, "房间已满。");
      const name = clean(msg.name, 16) || `玩家${this.state.players.length + 1}`;
      const player = {
        id: uid("pl"), name, token: uid("tk", 12), isSt: false, connected: true, voice: false, muted: false,
        ready: false, seat: this.state.players.length, roleConfirmed: false, engineId: null, conn: null
      };
      this.state.players.push(player);
      this.attach(sender, player);
      systemChat(this.state, `${player.name} 加入了房间。`);
      this.send(sender, { type: "session", token: player.token, userId: player.id, isSt: false, roomCode: this.state.code });
      this.broadcast();
      return;
    }

    const userId = sender.state?.userId;
    const member = userId ? getMember(this.state, userId) : null;
    if (!member) return this.sendError(sender, "请先创建或加入房间。");

    if (type === "voice:state") {
      member.voice = !!msg.joined;
      member.muted = member.voice ? !!msg.muted : false;
      this.broadcast();
      return;
    }

    if (type === "rtc:signal") {
      const target = getMember(this.state, String(msg.to || ""));
      if (!target || !target.conn) return;
      const data = msg.data;
      if (!data || JSON.stringify(data).length > 120000) return;
      this.send(target.conn, { type: "rtc:signal", from: member.id, data });
      return;
    }

    if (type === "chat:send") {
      const text = clean(msg.text, 500);
      if (!text) return;
      this.state.chat.push({ id: uid("m", 6), system: false, isSt: !!member.isSt, name: member.name, text, time: now() });
      if (this.state.chat.length > 120) this.state.chat.splice(0, this.state.chat.length - 120);
      this.broadcast();
      return;
    }

    if (type === "room:ready") {
      if (member.isSt) return;
      const rp = getRoomPlayer(this.state, member.id);
      if (!rp || this.state.phase !== "lobby") return;
      rp.ready = !!msg.ready;
      this.broadcast();
      return;
    }

    if (type === "room:start") {
      if (!member.isSt) return this.sendError(sender, "只有说书人可以开始游戏。");
      const result = startGame(this.state);
      if (result.error) return this.sendError(sender, result.error);
      this.broadcast();
      return;
    }

    if (type === "role:confirm") {
      if (member.isSt) return;
      const rp = getRoomPlayer(this.state, member.id);
      if (!rp || this.state.phase !== "reveal") return;
      rp.roleConfirmed = true;
      this.broadcast();
      return;
    }

    if (type === "start:firstNight") {
      if (!member.isSt) return this.sendError(sender, "只有说书人可以开始首夜。");
      if (this.state.phase !== "reveal") return this.sendError(sender, "当前不是发牌阶段。");
      if (this.state.players.some((p) => !p.roleConfirmed)) return this.sendError(sender, "还有玩家没有确认身份。");
      E.startNight(this.state.game, 1);
      this.setupNight();
      return;
    }

    if (type === "night:submit") {
      if (member.isSt) return;
      const rp = getRoomPlayer(this.state, member.id);
      if (!rp || !rp.engineId) return;
      if (this.state.phase !== "night" || this.state.nightState?.status !== "acting") return this.sendError(sender, "现在不是你的行动阶段。");
      const game = this.state.game;
      const step = E.currentNightStep(game);
      if (!step || step.playerId !== rp.engineId) return this.sendError(sender, "还没有轮到你。");
      const targetIds = Array.isArray(msg.targetIds) ? msg.targetIds.filter((id) => typeof id === "string") : [];
      const result = E.resolveNightChoice(game, step, targetIds);
      if (result.error) return this.sendError(sender, result.error);
      if (game.phase === "ended" || result.gameOver) {
        finishGame(this.state);
        this.broadcast();
        return;
      }
      if (result.needsImpTransfer) {
        this.state.nightState.status = "stDecision";
        this.state.nightState.resultFor = rp.engineId;
        this.state.nightState.pendingST = { type: "impTransfer", candidates: result.candidates || [] };
        this.broadcast();
        return;
      }
      if (result.needsMayorRedirect) {
        this.state.nightState.status = "stDecision";
        this.state.nightState.resultFor = rp.engineId;
        this.state.nightState.pendingST = {
          type: "mayorRedirect",
          mayorId: result.targetId,
          candidates: game.players.filter((p) => p.alive && p.id !== result.targetId).map((p) => p.id)
        };
        this.broadcast();
        return;
      }
      this.state.nightState.status = "resolved";
      this.state.nightState.result = result.display;
      this.state.nightState.resultFor = rp.engineId;
      this.broadcast();
      return;
    }

    if (type === "night:stDecision") {
      if (!member.isSt) return this.sendError(sender, "只有说书人可以裁定。");
      if (this.state.phase !== "night" || !this.state.nightState?.pendingST) return this.sendError(sender, "没有待裁定的效果。");
      const pending = this.state.nightState.pendingST;
      const game = this.state.game;
      let result;
      if (pending.type === "impTransfer") result = E.resolveImpTransfer(game, msg.targetId);
      else if (pending.type === "mayorRedirect") result = E.resolveMayorRedirect(game, pending.mayorId, msg.redirectId || null);
      else return this.sendError(sender, "未知裁定。");
      if (result.error) return this.sendError(sender, result.error);
      this.state.nightState.status = "resolved";
      this.state.nightState.result = result.display;
      this.state.nightState.pendingST = null;
      this.broadcast();
      return;
    }

    if (type === "night:next") {
      if (!member.isSt) return this.sendError(sender, "只有说书人可以推进夜晚。");
      if (this.state.phase !== "night") return this.sendError(sender, "当前不是夜晚。");
      if (this.state.nightState?.pendingST) return this.sendError(sender, "还有待裁定的效果。");
      const game = this.state.game;
      if (this.state.nightState?.status === "acting") E.addLog(game, "说书人跳过当前夜间步骤。", "st");
      const res = E.advanceNight(game);
      if (res.done) {
        if (game.phase === "ended") {
          finishGame(this.state);
          this.broadcast();
        } else {
          this.setupDay(res.deaths || []);
        }
      } else {
        this.state.nightState.status = "acting";
        this.state.nightState.result = null;
        this.state.nightState.resultFor = null;
        this.broadcast();
      }
      return;
    }

    if (type === "day:openNominations") {
      if (!member.isSt) return this.sendError(sender, "只有说书人可以开启提名。");
      if (this.state.phase !== "day") return this.sendError(sender, "当前不是白天。");
      if (this.state.dayState?.resolved) return this.sendError(sender, "今天已经结算。");
      this.state.dayState.nominationsOpen = true;
      systemChat(this.state, "说书人宣布：提名开始。");
      this.broadcast();
      return;
    }

    if (type === "nomination:create") {
      if (member.isSt) return this.sendError(sender, "说书人不能提名。");
      const rp = getRoomPlayer(this.state, member.id);
      if (!rp || !rp.engineId) return;
      if (this.state.phase !== "day" || !this.state.dayState?.nominationsOpen) return this.sendError(sender, "现在不能提名。");
      if (this.state.dayState.voteOpen) return this.sendError(sender, "先完成当前投票。");
      if (this.state.dayState.resolved) return this.sendError(sender, "今天已经结算。");
      const nominee = this.state.players.find((p) => p.engineId === msg.nomineeId);
      if (!nominee) return this.sendError(sender, "找不到被提名者。");
      const res = E.createNomination(this.state.game, rp.engineId, nominee.engineId);
      if (res.error) return this.sendError(sender, res.error);
      if (res.virginTriggered) {
        this.state.dayState.resolved = true;
        this.state.dayState.execution = { name: res.nominator.name, virgin: true, gameOver: this.state.game.phase === "ended" };
        systemChat(this.state, `${res.nominator.name} 提名 ${res.nominee.name}，处女能力触发，提名者被立即处决。`);
        if (this.state.game.phase === "ended") finishGame(this.state);
        this.broadcast();
        return;
      }
      this.state.dayState.currentNomination = res.nomination;
      this.state.dayState.voteOpen = true;
      this.state.dayState.votes = {};
      this.state.dayState.voteResult = null;
      systemChat(this.state, `${rp.name} 提名 ${nominee.name}，投票开始。`);
      this.broadcast();
      return;
    }

    if (type === "vote:cast") {
      if (member.isSt) return this.sendError(sender, "说书人不能投票。");
      const rp = getRoomPlayer(this.state, member.id);
      if (!rp || !rp.engineId) return;
      if (this.state.phase !== "day" || !this.state.dayState?.voteOpen) return this.sendError(sender, "现在没有正在进行的投票。");
      const game = this.state.game;
      const voter = E.getPlayer(game, rp.engineId);
      if (!voter) return;
      if (!E.getVoters(game).some((p) => p.id === voter.id)) return this.sendError(sender, "你没有投票资格。");
      if (this.state.dayState.votes[voter.id] !== undefined) return this.sendError(sender, "你已经投过票了。");
      const vote = msg.vote;
      if (!["yes", "no", "abstain"].includes(vote)) return this.sendError(sender, "无效的投票。");
      if (vote === "yes") {
        const restriction = E.getButlerRestriction(game, voter, { ...this.state.dayState.votes, [voter.id]: "yes" });
        if (restriction && restriction.masterVote !== "yes") return this.sendError(sender, `管家只能跟随主人 ${restriction.master.name} 投票；主人没有投赞成。`);
      }
      this.state.dayState.votes[voter.id] = vote;
      const allVoted = E.getVoters(game).every((p) => this.state.dayState.votes[p.id] !== undefined);
      if (allVoted) resolveCurrentVote(this.state);
      this.broadcast();
      return;
    }

    if (type === "vote:close") {
      if (!member.isSt) return this.sendError(sender, "只有说书人可以截止投票。");
      if (this.state.phase !== "day" || !this.state.dayState?.voteOpen) return this.sendError(sender, "没有正在进行的投票。");
      resolveCurrentVote(this.state);
      this.broadcast();
      return;
    }

    if (type === "nominations:end") {
      if (!member.isSt) return this.sendError(sender, "只有说书人可以结束提名。");
      if (this.state.phase !== "day") return this.sendError(sender, "当前不是白天。");
      if (this.state.dayState?.voteOpen) return this.sendError(sender, "先完成当前投票。");
      if (this.state.dayState?.resolved) return this.sendError(sender, "今天已经结算。");
      const res = E.endNominations(this.state.game);
      this.state.dayState.resolved = true;
      this.state.dayState.execution = res.executed ? { name: res.executed.name, gameOver: this.state.game.phase === "ended" } : null;
      systemChat(this.state, res.executed ? `${res.executed.name} 被处决。` : "无人被处决。");
      if (this.state.game.phase === "ended") finishGame(this.state);
      this.broadcast();
      return;
    }

    if (type === "day:nextNight") {
      if (!member.isSt) return this.sendError(sender, "只有说书人可以进入夜晚。");
      if (this.state.phase !== "day") return this.sendError(sender, "当前不是白天。");
      if (this.state.dayState?.voteOpen) return this.sendError(sender, "先完成当前投票。");
      if (!this.state.dayState?.resolved) return this.sendError(sender, "请先结束提名。");
      E.startNight(this.state.game, this.state.game.day + 1);
      this.setupNight();
      return;
    }

    if (type === "room:restart") {
      if (!member.isSt) return this.sendError(sender, "只有说书人可以重开。");
      this.state.phase = "lobby";
      this.state.game = null;
      this.state.nightState = null;
      this.state.dayState = null;
      this.state.players.forEach((p) => { p.ready = false; p.roleConfirmed = false; p.engineId = null; });
      systemChat(this.state, "说书人重开了房间，所有人回到准备状态。");
      this.broadcast();
      return;
    }

    if (type === "room:leave") {
      if (member.isSt) {
        member.connected = false;
        member.conn = null;
        member.voice = false;
        member.muted = false;
        systemChat(this.state, "说书人离开了房间。");
        this.broadcast();
      } else if (this.state.phase === "lobby") {
        this.state.players = this.state.players.filter((p) => p.id !== member.id);
        this.state.players.forEach((p, i) => { p.seat = i; });
        systemChat(this.state, `${member.name} 离开了房间。`);
        sender.setState(null);
        this.broadcast();
      } else {
        member.connected = false;
        member.conn = null;
        member.voice = false;
        member.muted = false;
        systemChat(this.state, `${member.name} 离开了房间。`);
        this.broadcast();
      }
      return;
    }
  }

  setupNight() {
    const game = this.state.game;
    this.state.phase = "night";
    this.state.nightState = { status: "acting", result: null, resultFor: null, pendingST: null };
    if (!E.currentNightStep(game)) this.state.nightState.status = "empty";
    systemChat(this.state, `第 ${game.night} 夜开始。`);
    this.broadcast();
  }

  setupDay(deaths) {
    const game = this.state.game;
    this.state.phase = "day";
    this.state.dayState = {
      nominationsOpen: false,
      voteOpen: false,
      votes: {},
      currentNomination: null,
      voteResult: null,
      resolved: false,
      execution: null,
      deaths: (deaths || []).map((p) => p.name)
    };
    this.state.nightState = null;
    const text = this.state.dayState.deaths.length
      ? `第 ${game.day} 天黎明：${this.state.dayState.deaths.join("、")} 死亡。`
      : `第 ${game.day} 天黎明：昨夜无人死亡。`;
    systemChat(this.state, text);
    this.broadcast();
  }
}

function startGame(state) {
  if (state.phase !== "lobby") return { error: "游戏已经开始。" };
  if (state.players.length < MIN_PLAYERS) return { error: `至少需要 ${MIN_PLAYERS} 名玩家。` };
  if (state.players.length > MAX_PLAYERS) return { error: `最多 ${MAX_PLAYERS} 名玩家。` };
  if (state.players.some((p) => !p.ready)) return { error: "还有玩家没有准备。" };
  if (state.players.some((p) => !p.connected)) return { error: "还有玩家掉线。" };
  const ordered = state.players.slice().sort((a, b) => a.seat - b.seat);
  const game = E.createGame(ordered.map((p) => p.name));
  E.assignRoles(game);
  state.game = game;
  state.phase = "reveal";
  state.nightState = null;
  state.dayState = null;
  ordered.forEach((rp, i) => { rp.engineId = game.players[i].id; rp.roleConfirmed = false; });
  systemChat(state, `游戏开始：${ordered.length} 人局。请查看身份，并由说书人确认后进入首夜。`);
  return { ok: true };
}
function finishGame(state) {
  const game = state.game;
  if (!game) return;
  if (game.phase !== "ended") {
    game.phase = "ended";
    game.winner = game.winner || "good";
    game.endReason = game.endReason || "游戏结束";
  }
  state.phase = "ended";
}
function resolveCurrentVote(state) {
  const game = state.game;
  const day = state.dayState;
  if (!game || !day || !day.currentNomination) return;
  let res = E.resolveVote(game, day.currentNomination, day.votes);
  if (res.error) {
    for (const [id, vote] of Object.entries(day.votes)) {
      if (vote !== "yes") continue;
      const voter = E.getPlayer(game, id);
      if (!voter) continue;
      const restriction = E.getButlerRestriction(game, voter, day.votes);
      if (restriction && restriction.masterVote !== "yes") day.votes[id] = "abstain";
    }
    res = E.resolveVote(game, day.currentNomination, day.votes);
  }
  if (res.error) return;
  const nominee = byEngine(state, day.currentNomination.nomineeId);
  day.voteOpen = false;
  day.voteResult = {
    nomineeName: nominee ? nominee.name : "?",
    yesCount: res.yesCount,
    threshold: res.threshold,
    passed: res.passed
  };
  day.currentNomination = null;
  systemChat(state, `投票结果：${day.voteResult.nomineeName} 获得 ${res.yesCount} 票（阈值 ${res.threshold}），${res.passed ? "通过" : "未通过"}。`);
}
window.RoomServer = RoomServer;
