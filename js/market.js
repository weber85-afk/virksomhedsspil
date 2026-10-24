// Markedet: priserne svinger fra dag til dag. Sælger man meget af det samme, falder prisen.

// Ekstra faktor fra begivenheder (fx en konkurrent eller en ny mode)
G.effectFactor = function (type, good) {
  let f = 1;
  for (const e of G.state.effects) if (e.type === type && (!e.good || e.good === good)) f *= e.factor;
  return f;
};

// Prisen kunderne betaler for en vare lige nu
G.price = function (good) {
  const cfg = CONFIG.goods[good];
  const m = G.state.market[good];
  const saturation = 1 / (1 + m.saturation / CONFIG.market.saturationSales);
  let p = cfg.basePrice * m.trend * saturation * G.effectFactor('price', good);
  if (G.has('quality') && !cfg.raw) p *= 1.1;
  return Math.max(1, Math.round(p));
};

// Prisen for at købe en råvare
G.rawPrice = function (good) {
  const m = G.state.market[good];
  return Math.max(1, Math.round(CONFIG.goods[good].basePrice * m.trend * G.effectFactor('rawPrice', good) * 10) / 10);
};

G.buyRaw = function (good, qty, quiet = false) {
  const free = G.storageFree();
  qty = Math.min(qty, free);
  if (qty <= 0) {
    if (!quiet) G.message('📦 Lageret er fuldt!', 'bad');
    return;
  }
  const cost = Math.ceil(G.rawPrice(good) * qty);
  if (!G.canPay(cost)) {
    if (!quiet) G.message('💸 Du har ikke penge nok', 'bad');
    return;
  }
  G.addMoney(-cost, 'råvarer');
  G.state.stock[good] += qty;
  G.state.stats.bought[good] = (G.state.stats.bought[good] || 0) + qty;
  if (!G.state.known.includes(good)) G.state.known.push(good);
  if (!quiet) G.message(`🚚 ${G.label(good, qty)} er kommet på lageret`, 'good');
};

// Sælg til grossisten: lidt lavere pris, men med det samme
G.wholesalePrice = (good) => Math.max(1, Math.round(G.price(good) * CONFIG.market.wholesale));

G.sellWholesale = function (good, qty, quiet = false) {
  const s = G.state;
  qty = Math.min(qty, s.stock[good]);
  if (qty <= 0) return 0;
  const income = Math.round(G.wholesalePrice(good) * qty * G.effectFactor('investor'));
  s.stock[good] -= qty;
  G.addMoney(income, 'salg');
  s.market[good].saturation += qty;
  s.stats.sold[good] = (s.stats.sold[good] || 0) + qty;
  G.emit('sold', { good, qty, income });
  if (!quiet) G.message(`🚚 Grossisten købte ${G.label(good, qty)} for ${G.fmt(income)}`, 'good');
  return income;
};

// Hver morgen: priserne ændrer sig lidt
G.marketNewDay = function () {
  const mc = CONFIG.market;
  for (const [id, m] of Object.entries(G.state.market)) {
    const raw = CONFIG.goods[id].raw;
    const min = raw ? mc.rawTrendMin : mc.trendMin;
    const max = raw ? mc.rawTrendMax : mc.trendMax;
    // Prisen går lidt op eller ned, og trækkes langsomt mod normal
    m.trend += G.rand(-mc.trendChange, mc.trendChange) + (1 - m.trend) * 0.08;
    m.trend = Math.max(min, Math.min(max, m.trend));
    m.saturation *= 0.55;
    m.history.push(raw ? G.rawPrice(id) : G.price(id));
    if (m.history.length > 14) m.history.shift();
  }
};

// Er prisen god eller dårlig i forhold til normalt?
G.priceMood = function (good) {
  const ratio = G.price(good) / CONFIG.goods[good].basePrice;
  if (ratio > 1.2) return { text: '🔥 Super pris!', cls: 'good' };
  if (ratio > 1.05) return { text: '👍 God pris', cls: 'good' };
  if (ratio < 0.8) return { text: '👎 Lav pris', cls: 'bad' };
  return { text: '😐 Normal pris', cls: '' };
};
