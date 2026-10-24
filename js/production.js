// Produktion: maskinerne laver varer af det, man lægger i dem.
// Man (eller en hjælper) bærer råvarer hen til maskinen og henter de færdige ting igen.

G.storageMax = () => CONFIG.startStorage + G.state.storageUpgrades * CONFIG.storagePerUpgrade;
G.storageUsed = () => Object.values(G.state.stock).reduce((a, b) => a + b, 0);
G.storageFree = () => G.storageMax() - G.storageUsed();
G.slotsMax = () => CONFIG.slotsStart + G.state.slotUpgrades * CONFIG.slotsPerUpgrade;
G.slotsTotal = () => CONFIG.slotsStart + CONFIG.slotUpgrades.length * CONFIG.slotsPerUpgrade;
G.machineAt = (slot) => G.state.machines.find((m) => m.slot === slot);
G.freeSlot = () => {
  for (let i = 0; i < G.slotsMax(); i++) if (!G.machineAt(i)) return i;
  return -1;
};

G.workerAt = (place) => G.state.workers.find((w) => w.place === place);
G.machineName = (m) => `${CONFIG.machines[m.type].emoji} ${CONFIG.machines[m.type].name} (plads ${m.slot + 1})`;

const bufTotal = (obj) => Object.values(obj).reduce((a, b) => a + b, 0);

// --- Det man bærer ---
G.carryMax = () => (G.has('trolley') ? CONFIG.carry.trolleyMax : CONFIG.carry.max);
G.carryRoom = (good) => {
  const c = G.state.carry;
  if (!c) return G.carryMax();
  return c.good === good ? G.carryMax() - c.n : 0;
};
// Tag noget op. Giver hvor mange man fik
G.pickUp = function (good, n) {
  const s = G.state;
  n = Math.min(n, G.carryRoom(good));
  if (n <= 0) return 0;
  s.carry = { good, n: (s.carry?.n ?? 0) + n };
  return n;
};
// Læg noget fra sig. Giver hvor mange man lagde
G.putDown = function (n) {
  const s = G.state;
  if (!s.carry) return 0;
  n = Math.min(n, s.carry.n);
  s.carry.n -= n;
  if (s.carry.n <= 0) s.carry = null;
  return n;
};

// Hvor hurtigt en maskine arbejder
G.machineSpeed = function (m) {
  let speed = 1 + (m.level - 1) * CONFIG.machineUpgradeSpeed;
  if (G.has('sharpTools')) speed *= 1.15;
  if (G.has('superTools')) speed *= 1.25;
  const w = G.workerAt(m.id);
  if (w?.skill === 'fast') speed *= 1.2 + (w.level - 1) * 0.05;
  return speed;
};

G.canBuyMachine = (type) => {
  const cfg = CONFIG.machines[type];
  return !cfg.research || G.has(cfg.research);
};

G.buyMachine = function (type, slot = G.freeSlot()) {
  const cfg = CONFIG.machines[type];
  if (slot < 0 || slot >= G.slotsMax() || G.machineAt(slot)) {
    G.message('🏭 Der er ikke plads til flere maskiner. Gør værkstedet større!', 'bad');
    return false;
  }
  if (!G.pay(cfg.price, 'maskiner')) return false;
  G.state.machines.push(newMachine(type, slot));
  G.message(`${cfg.emoji} Du købte en ${cfg.name.toLowerCase()}! Læg ${Object.keys(cfg.input).map((g) => CONFIG.goods[g].emoji).join(' og ')} i den`, 'good');
  G.emit('machineBought', { type });
  return true;
};

G.upgradeCost = (m) => Math.round(CONFIG.machines[m.type].price * CONFIG.machineUpgradePrice * m.level);

G.upgradeMachine = function (id) {
  const m = G.state.machines.find((x) => x.id === id);
  if (!m || m.level >= CONFIG.maxMachineLevel) return;
  if (!G.pay(G.upgradeCost(m), 'maskiner')) return;
  m.level++;
  G.message(`⬆️ ${CONFIG.machines[m.type].name} er nu niveau ${m.level}`, 'good');
};

G.sellMachine = function (id) {
  const s = G.state;
  const m = s.machines.find((x) => x.id === id);
  if (!m) return;
  const refund = Math.round(CONFIG.machines[m.type].price * 0.5);
  G.addMoney(refund, 'maskiner');
  // Det der lå i maskinen, kommer på lageret
  for (const buf of [m.inBuf, m.outBuf]) for (const [g, n] of Object.entries(buf)) s.stock[g] += n;
  for (const w of s.workers) if (w.place === id) w.place = null;
  s.machines.splice(s.machines.indexOf(m), 1);
  G.message(`Du solgte maskinen for ${G.fmt(refund)}`);
  G.emit('machineSold');
};

// --- Læg i og tag ud af maskiner ---
// Hvor mange af 'good' maskinen kan tage imod
G.machineRoom = (m, good) => (CONFIG.machines[m.type].input[good] ? CONFIG.machineInputMax - (m.inBuf[good] || 0) : 0);

G.loadMachine = function (m, good, n) {
  n = Math.min(n, G.machineRoom(m, good));
  if (n <= 0) return 0;
  m.inBuf[good] = (m.inBuf[good] || 0) + n;
  G.state.stats.loaded += n;
  return n;
};

// Den første færdige vare i maskinen: { good, n } eller null
G.machineOutput = (m) => {
  const entry = Object.entries(m.outBuf).find(([, n]) => n > 0);
  return entry ? { good: entry[0], n: entry[1] } : null;
};

G.takeFromMachine = function (m, good, n) {
  n = Math.min(n, m.outBuf[good] || 0);
  m.outBuf[good] -= n;
  return n;
};

// Køb råvarer, når pallen er ved at være tom (kræver forskning i automatisk indkøb)
let autoBuyTimer = 0;
function autoBuy(dt) {
  autoBuyTimer += dt;
  if (autoBuyTimer < 1) return;
  autoBuyTimer = 0;
  const s = G.state;
  for (const [id, g] of Object.entries(CONFIG.goods)) {
    if (!g.raw || !s.known.includes(id) || s.stock[id] >= 15) continue;
    if (s.money > 200) G.buyRaw(id, Math.min(30, G.storageFree()), true);
  }
}

G.tickProduction = function (dt) {
  const s = G.state;
  if (G.has('autobuy')) autoBuy(dt);
  for (const m of s.machines) {
    const cfg = CONFIG.machines[m.type];
    if (m.brokenDays > 0) {
      m.status = '🔧 I stykker';
      continue;
    }
    if (!m.busy) {
      if (bufTotal(m.outBuf) >= CONFIG.machineOutputMax) {
        m.status = '📦 Fuld! Tøm den';
        continue;
      }
      const missing = Object.entries(cfg.input).find(([good, n]) => (m.inBuf[good] || 0) < n);
      if (missing) {
        m.status = `⚠️ Mangler ${CONFIG.goods[missing[0]].emoji}`;
        continue;
      }
      for (const [good, n] of Object.entries(cfg.input)) m.inBuf[good] -= n;
      m.busy = true;
      m.progress = 0;
    }
    m.progress += dt * G.machineSpeed(m);
    m.status = '✅ Arbejder';
    if (m.progress < cfg.time) continue;

    const worker = G.workerAt(m.id);
    for (const [good, n] of Object.entries(cfg.output)) {
      let made = n;
      // Omhyggelige medarbejdere laver nogle gange en ekstra
      if (worker?.skill === 'careful' && Math.random() < 0.15 + worker.level * 0.05) made++;
      m.outBuf[good] = (m.outBuf[good] || 0) + made;
      s.stats.made[good] = (s.stats.made[good] || 0) + made;
      if (!s.known.includes(good)) {
        s.known.push(good);
        G.message(`🎉 Du har lavet din første ${CONFIG.goods[good].emoji} ${CONFIG.goods[good].name.toLowerCase()}!`, 'good');
      }
      G.emit('made', { good, amount: made, machine: m });
    }
    m.busy = false;
    m.progress = 0;
  }
};
