/* In-memory / localStorage stub until the real repo + Supabase exist. */
window.STUB = {
  players: [
    { id: "priya", name: "Priya Shah", kind: "self", email: "priya@example.com", position: 1 },
    { id: "dan", name: "Dan Shirley", kind: "self", email: "dan@example.com", position: 2 },
    { id: "mo", name: "Mo Khan", kind: "self", email: "mo@example.com", position: 3 },
    { id: "jess", name: "Jess Cole", kind: "managed", email: null, position: 4 },
    { id: "alex", name: "Alex Reid", kind: "self", email: "alex@example.com", position: 5 },
    { id: "sam", name: "Sam Okafor", kind: "managed", email: null, position: 6 }
  ],
  staff: { id: "staff", name: "Bar staff", kind: "staff" },

  sessionKey: "hpt-session",
  matchesKey: "hpt-matches",
  seedKey: "hpt-matches-seed",
  seedVersion: "1",

  player(id) {
    return this.players.find((p) => p.id === id) || null;
  },

  selfServe() {
    return this.players.filter((p) => p.kind === "self");
  },

  getSession() {
    try {
      return JSON.parse(localStorage.getItem(this.sessionKey) || "null");
    } catch {
      return null;
    }
  },

  setSession(session) {
    localStorage.setItem(this.sessionKey, JSON.stringify(session));
  },

  clearSession() {
    localStorage.removeItem(this.sessionKey);
  },

  daysAgo(n) {
    const date = new Date();
    date.setDate(date.getDate() - n);
    return date.toISOString();
  },

  daysFrom(n) {
    const date = new Date();
    date.setDate(date.getDate() + n);
    return date.toISOString();
  },

  seedMatches() {
    return [
      {
        id: "seed-pending-alex-mo",
        reporterId: "alex",
        opponentId: "mo",
        homeName: "Alex Reid",
        awayName: "Mo Khan",
        homeFrames: 5,
        awayFrames: 4,
        winnerId: "alex",
        winnerName: "Alex Reid",
        rules: "epa",
        status: "pending",
        notice: "Stub seed: confirmation email to mo@example.com.",
        playedAt: this.daysAgo(1),
        confirmBy: this.daysFrom(6),
        needsStaff: false
      },
      {
        id: "seed-conceded-jess-sam",
        reporterId: "jess",
        opponentId: "sam",
        homeName: "Jess Cole",
        awayName: "Sam Okafor",
        homeFrames: 5,
        awayFrames: 2,
        winnerId: "jess",
        winnerName: "Jess Cole",
        rules: "international",
        status: "conceded",
        notice: "Stub seed: Sam is managed — 7 days lapsed, conceded.",
        playedAt: this.daysAgo(9),
        confirmBy: this.daysAgo(2),
        needsStaff: true
      },
      {
        id: "seed-dan-priya",
        reporterId: "dan",
        opponentId: "priya",
        homeName: "Dan Shirley",
        awayName: "Priya Shah",
        homeFrames: 5,
        awayFrames: 4,
        winnerId: "dan",
        winnerName: "Dan Shirley",
        rules: "epa",
        status: "confirmed",
        notice: "Stub seed: Priya confirmed.",
        playedAt: this.daysAgo(4),
        confirmBy: this.daysAgo(0),
        needsStaff: false
      },
      {
        id: "seed-sam-alex",
        reporterId: "sam",
        opponentId: "alex",
        homeName: "Sam Okafor",
        awayName: "Alex Reid",
        homeFrames: 2,
        awayFrames: 5,
        winnerId: "alex",
        winnerName: "Alex Reid",
        rules: "epa",
        status: "confirmed",
        notice: "Stub seed: staff entered for Sam.",
        playedAt: this.daysAgo(8),
        confirmBy: this.daysAgo(1),
        needsStaff: false
      },
      {
        id: "seed-sam-mo",
        reporterId: "sam",
        opponentId: "mo",
        homeName: "Sam Okafor",
        awayName: "Mo Khan",
        homeFrames: 1,
        awayFrames: 5,
        winnerId: "mo",
        winnerName: "Mo Khan",
        rules: "international",
        status: "confirmed",
        notice: "Stub seed: staff entered for Sam.",
        playedAt: this.daysAgo(11),
        confirmBy: this.daysAgo(4),
        needsStaff: false
      },
      {
        id: "seed-alex-jess",
        reporterId: "alex",
        opponentId: "jess",
        homeName: "Alex Reid",
        awayName: "Jess Cole",
        homeFrames: 6,
        awayFrames: 4,
        winnerId: "alex",
        winnerName: "Alex Reid",
        rules: "international",
        status: "confirmed",
        notice: "Stub seed: staff confirmed (Jess is managed).",
        playedAt: this.daysAgo(14),
        confirmBy: this.daysAgo(7),
        needsStaff: true
      },
      {
        id: "seed-mo-dan",
        reporterId: "mo",
        opponentId: "dan",
        homeName: "Mo Khan",
        awayName: "Dan Shirley",
        homeFrames: 5,
        awayFrames: 3,
        winnerId: "mo",
        winnerName: "Mo Khan",
        rules: "epa",
        status: "confirmed",
        notice: "Stub seed: Dan confirmed.",
        playedAt: this.daysAgo(18),
        confirmBy: this.daysAgo(11),
        needsStaff: false
      }
    ];
  },

  ensureSeed() {
    if (localStorage.getItem(this.seedKey) === this.seedVersion) return;
    this.saveMatches(this.seedMatches());
    localStorage.setItem(this.seedKey, this.seedVersion);
  },

  getMatches() {
    this.ensureSeed();
    try {
      return JSON.parse(localStorage.getItem(this.matchesKey) || "[]");
    } catch {
      return [];
    }
  },

  saveMatches(matches) {
    localStorage.setItem(this.matchesKey, JSON.stringify(matches));
  },

  addMatch(match) {
    const matches = this.getMatches();
    matches.unshift(match);
    this.saveMatches(matches);
    return match;
  },

  updateMatch(id, patch) {
    const matches = this.getMatches().map((m) => (m.id === id ? { ...m, ...patch } : m));
    this.saveMatches(matches);
    return matches.find((m) => m.id === id);
  },

  getBoard() {
    const rows = this.players.map((p) => ({
      ...p,
      seed: p.position,
      position: p.position,
      played: 0,
      won: 0,
      lost: 0,
      pending: 0
    }));
    const byId = Object.fromEntries(rows.map((r) => [r.id, r]));
    const settled = this.getMatches()
      .filter((m) => m.status === "confirmed" || m.status === "conceded")
      .slice()
      .reverse();

    for (const match of this.getMatches()) {
      if (match.status === "pending") {
        if (byId[match.reporterId]) byId[match.reporterId].pending += 1;
        if (byId[match.opponentId]) byId[match.opponentId].pending += 1;
      }
    }

    for (const match of settled) {
      const home = byId[match.reporterId];
      const away = byId[match.opponentId];
      if (!home || !away) continue;
      home.played += 1;
      away.played += 1;
      if (match.winnerId === home.id) {
        home.won += 1;
        away.lost += 1;
      } else {
        away.won += 1;
        home.lost += 1;
      }
      const higher = home.position < away.position ? home : away;
      const lower = higher === home ? away : home;
      if (match.winnerId === lower.id) {
        const top = higher.position;
        const foot = lower.position;
        lower.position = top;
        higher.position = foot;
      }
    }

    return rows
      .map((r) => ({ ...r, movement: r.seed - r.position }))
      .sort((a, b) => a.position - b.position);
  }
};
