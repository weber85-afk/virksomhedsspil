// Spillets tilstand: alt hvad der skal huskes, når man gemmer.
// G er det fælles objekt, som alle dele af spillet bruger.
const G = {
  state: null,
  listeners: {},

  // Små hjælpere
  fmt: (n) => `${Math.round(n).toLocaleString('da-DK')} kr`,
  num: (n) => Math.round(n).toLocaleString('da-DK'),
  rand: (min, max) => min + Math.random() * (max - min),
  randInt: (min, max) => Math.floor(min + Math.random() * (max - min + 1)),
  pick: (list) => list[Math.floor(Math.random() * list.length)],
  uid: () => Math.random().toString(36).slice(2, 9),
  good: (id) => CONFIG.goods[id],
  label: (id, n) => `${n !== undefined ? G.num(n) + ' ' : ''}${CONFIG.goods[id].emoji} ${CONFIG.goods[id].name}`,

  // Beskeder (vises nederst i hjørnet og i loggen)
  message(text, type = 'info') {
    const s = G.state;
    s.log.unshift({ day: s.day, text });
    s.log.length = Math.min(s.log.length, 40);
    G.ui?.toast(text, type);
  },

  on(name, fn) {
    (G.listeners[name] ||= []).push(fn);
  },
  emit(name, data) {
    for (const fn of G.listeners[name] || []) fn(data);
  },

  has: (researchId) => G.state.research.done.includes(researchId),

  // Pengene ændrer sig. kind bruges til regnskabet (fx 'salg', 'løn')
  addMoney(amount, kind) {
    const s = G.state;
    s.money += amount;
    const book = s.ledger.today;
    book[kind] = (book[kind] || 0) + amount;
    if (amount > 0 && kind !== 'lån' && kind !== 'opsparing') s.totalEarned += amount;
  },
  canPay: (amount) => G.state.money >= amount,
  pay(amount, kind) {
    if (!G.canPay(amount)) {
      G.message('💸 Du har ikke penge nok', 'bad');
      return false;
    }
    G.addMoney(-amount, kind);
    return true;
  },
};

function newState() {
  const stock = {};
  for (const id of Object.keys(CONFIG.goods)) stock[id] = 0;
  stock.wood = 20;
  const market = {};
  for (const id of Object.keys(CONFIG.goods)) market[id] = { trend: 1, saturation: 0, history: [] };
  const shelves = [];
  for (let i = 0; i < CONFIG.shelves.count; i++) shelves.push({ good: null, n: 0 });
  return {
    version: 2,
    started: Date.now(),
    money: CONFIG.startMoney,
    reputation: CONFIG.startReputation,
    day: 1,
    dayTime: 0,
    totalEarned: 0,
    stock,                 // Det der ligger på pallerne på lageret
    shelves,               // Hylderne i butikken
    carry: null,           // Det du bærer: { good, n }
    player: null,          // Hvor du står: { x, z, yaw }
    known: ['wood'],
    storageUpgrades: 0,
    slotUpgrades: 0,
    machines: [newMachine('bench', 0, 'm1')],
    workers: [],
    candidates: [],
    candidatesIn: 0,
    market,
    research: { done: [], current: null },
    regulars: { unlocked: [], orders: [], nextIn: 2 },
    contracts: { offers: [], active: [], nextIn: 1 },
    loan: null,
    savings: 0,
    adDays: 0,
    cities: ['home'],
    goalsDone: [],
    effects: [],
    nextEventIn: 3,
    pendingChoice: null,
    stats: { made: {}, sold: {}, bought: {}, loaded: 0, shelved: 0, contractsDone: 0, regularsServed: 0, hired: 0 },
    ledger: { today: {}, yesterday: {} },
    log: [],
    seenIntro: false,
  };
}

// En maskine på plads nummer 'slot'. inBuf = råvarer i maskinen, outBuf = færdige ting
function newMachine(type, slot, id = 'm' + G.uid()) {
  return { id, type, slot, level: 1, progress: 0, busy: false, inBuf: {}, outBuf: {}, status: '' };
}

// --- Gem ---
// Hver spiller (fx søskende eller en ven) har sit eget gemte spil i browseren.
// Den første spiller bruger den gamle nøgle, så spil fra før der var flere spillere ikke forsvinder.
const PLAYERS_KEY = 'virksomhedsspil-spillere';
const ACTIVE_KEY = 'virksomhedsspil-aktiv';
const FIRST_KEY = 'virksomhedsspil-gem';

function readJson(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}
function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

let players = readJson(PLAYERS_KEY);
if (!Array.isArray(players) || !players.length) {
  players = [{ id: 'p1', name: 'Spiller 1', key: FIRST_KEY }];
  writeJson(PLAYERS_KEY, players);
}
let activePlayer = players.find((p) => p.id === (() => { try { return localStorage.getItem(ACTIVE_KEY); } catch { return null; } })()) ?? players[0];

G.save = function () {
  if (G.resetting) return false;
  return writeJson(activePlayer.key, G.state);
};

// Lav et gemt spil om til et spil, der kan spilles (nye ting får standardværdier)
function fromSave(data) {
  if (!data || data.version !== 2) return null;   // Gem fra den gamle udgave uden 3D bruges ikke
  const state = { ...newState(), ...data };
  for (const id of Object.keys(CONFIG.goods)) {
    state.stock[id] ??= 0;
    state.market[id] ??= { trend: 1, saturation: 0, history: [] };
  }
  state.stats = { ...newState().stats, ...data.stats };
  return state;
}

G.load = function () {
  const state = fromSave(readJson(activePlayer.key));
  if (!state) return false;
  G.state = state;
  return true;
};

G.reset = function () {
  G.resetting = true;
  try {
    localStorage.removeItem(activePlayer.key);
  } catch {}
  location.reload();
};

G.saves = {
  get players() { return players; },
  get active() { return activePlayer; },

  // Lidt info om en spillers gemte spil (eller null hvis der ikke er noget)
  info(player) {
    const data = player === activePlayer && G.state ? G.state : readJson(player.key);
    if (!data || data.version !== 2) return null;
    return { day: data.day, money: data.money };
  },

  // Skift til en anden spiller (siden genindlæses med den spillers spil)
  switchTo(id) {
    G.save();
    try {
      localStorage.setItem(ACTIVE_KEY, id);
    } catch {}
    G.resetting = true;
    location.reload();
  },

  addPlayer(name) {
    const id = `p${Date.now()}`;
    players.push({ id, name, key: `virksomhedsspil-gem-${id}` });
    writeJson(PLAYERS_KEY, players);
    G.saves.switchTo(id);
  },

  rename(name) {
    activePlayer.name = name;
    writeJson(PLAYERS_KEY, players);
  },

  // Gem spillet som en fil (fx for at flytte det til en anden computer eller hjemmeside)
  exportFile() {
    G.emit('beforeSave');
    G.save();
    const file = { game: 'virksomhedsspil', version: 2, name: activePlayer.name, savedAt: Date.now(), data: G.state };
    const blob = new Blob([JSON.stringify(file)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `virksomhed-${activePlayer.name.toLowerCase().replace(/[^a-z0-9æøå]+/g, '-')}-dag-${G.state.day}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  },

  // Hent et spil fra en fil. Det erstatter den nuværende spillers spil.
  importFile() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.addEventListener('change', async () => {
      const chosen = input.files?.[0];
      if (!chosen) return;
      let file;
      try {
        file = JSON.parse(await chosen.text());
      } catch {
        file = null;
      }
      if (file?.game !== 'virksomhedsspil' || !fromSave(file.data)) {
        alert('Det er ikke et gemt spil fra "Fra værksted til imperium" 🤔');
        return;
      }
      if (!confirm(`Hent ${file.name}s spil (dag ${file.data.day}, ${G.fmt(file.data.money)})? Det erstatter spillet for ${activePlayer.name}.`)) return;
      writeJson(activePlayer.key, file.data);
      if (file.name && /^Spiller \d+$/.test(activePlayer.name)) G.saves.rename(file.name);
      G.resetting = true;
      location.reload();
    });
    input.click();
  },
};
