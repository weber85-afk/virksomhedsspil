// Kunder:
//  - Almindelige kunder kommer ind i butikken og køber selv fra lageret.
//  - Faste kunder bestiller jævnligt og betaler ekstra. Man leverer med en knap.
//  - Store kontrakter: firmaer bestiller mange varer med deadline og bonus.

let customerTimer = 0;
let missedToday = 0;

G.products = () => G.state.known.filter((id) => CONFIG.goods[id].demand > 0);

G.customersPerDay = function () {
  const s = G.state;
  let rate = CONFIG.customers.perDay;
  if (G.has('sign')) rate *= 1.2;
  if (s.adDays > 0) rate *= CONFIG.adBoost;
  for (const w of s.workers) if (w.place === 'shop') rate *= 1 + (w.skill === 'seller' ? 0.3 + w.level * 0.08 : 0.1);
  rate *= 0.5 + s.reputation / 100;
  rate *= s.cities.reduce((sum, id) => sum + CONFIG.cities.find((c) => c.id === id).customers, 0);
  rate *= G.effectFactor('customers');
  return rate;
};

// --- Hylderne i butikken ---
G.shelfCap = () => (G.has('bigShelves') ? CONFIG.shelves.bigCapacity : CONFIG.shelves.capacity);
G.shelfWith = (good) => G.state.shelves.findIndex((sh) => sh.good === good && sh.n > 0);
G.onShelves = (good) => G.state.shelves.reduce((sum, sh) => sum + (sh.good === good ? sh.n : 0), 0);

// Hvor mange af 'good' der kan stilles på hylde i
G.shelfRoom = (i, good) => {
  const sh = G.state.shelves[i];
  if (CONFIG.goods[good].demand <= 0) return 0;
  if (sh.n > 0 && sh.good !== good) return 0;
  return G.shelfCap() - sh.n;
};

G.putOnShelf = function (i, good, n) {
  const sh = G.state.shelves[i];
  n = Math.min(n, G.shelfRoom(i, good));
  if (n <= 0) return 0;
  sh.good = good;
  sh.n += n;
  G.state.stats.shelved += n;
  return n;
};

G.takeFromShelf = function (i, n) {
  const sh = G.state.shelves[i];
  n = Math.min(n, sh.n);
  sh.n -= n;
  if (sh.n <= 0) sh.good = null;
  return n;
};

// Hvad vil en kunde gerne have? Mest det der står på hylderne
function chooseWish() {
  const products = G.products();
  if (!products.length) return null;
  const s = G.state;
  const favorites = s.cities.map((id) => CONFIG.cities.find((c) => c.id === id).favorite).filter(Boolean);
  const weights = products.map((id) => CONFIG.goods[id].demand * s.market[id].trend * (favorites.includes(id) ? 2 : 1)
    * G.effectFactor('demand', id) * (G.onShelves(id) > 0 ? 1 : CONFIG.customers.notOnShelf));
  let r = Math.random() * weights.reduce((a, b) => a + b, 0);
  return products.find((id, i) => (r -= weights[i]) < 0) ?? products[0];
}

// En kunde fandt ikke det, den ville have
G.customerSad = function (good) {
  const s = G.state;
  missedToday++;
  if (missedToday <= CONFIG.customers.maxSadPerDay) s.reputation = Math.max(0, s.reputation - CONFIG.customers.reputationSad);
  if (missedToday <= 2) G.message(`😞 En kunde ville købe ${G.label(good)}, men hylderne var tomme`, 'bad');
};

// En kunde betaler ved kassen
G.customerPays = function (good, qty) {
  const s = G.state;
  const income = Math.round(G.price(good) * qty * G.effectFactor('investor'));
  s.market[good].saturation += qty;
  s.stats.sold[good] = (s.stats.sold[good] || 0) + qty;
  G.addMoney(income, 'salg');
  s.reputation = Math.min(100, s.reputation + CONFIG.customers.reputationHappy);
  G.emit('sold', { good, qty, income });
  return income;
};

G.tickCustomers = function (dt) {
  customerTimer += dt;
  const interval = CONFIG.dayLength / G.customersPerDay();
  while (customerTimer >= interval) {
    customerTimer -= interval;
    const good = chooseWish();
    // Selve kunden er en figur, der går ind i butikken (people.js)
    if (good) G.people?.spawnCustomer(good, G.randInt(1, CONFIG.customers.maxPerVisit));
  }
  // Automatisk salg: ekstra varer (over 30 af hver) sælges til grossisten
  if (G.has('autosell')) {
    for (const id of Object.keys(CONFIG.goods).filter((g) => !CONFIG.goods[g].raw)) {
      const extra = G.state.stock[id] - 30;
      if (extra > 0) G.sellWholesale(id, extra, true);
    }
  }
};

// Varer til bestillinger tages først fra det man bærer, og så fra lageret
G.available = (good) => G.state.stock[good] + (G.state.carry?.good === good ? G.state.carry.n : 0);
G.takeGoods = function (good, n) {
  const s = G.state;
  let taken = 0;
  if (s.carry?.good === good) taken = G.putDown(n);
  const fromStock = Math.min(n - taken, s.stock[good]);
  s.stock[good] -= fromStock;
  return taken + fromStock;
};

// --- Faste kunder ---
function newRegularOrder(regular) {
  const s = G.state;
  const cfg = CONFIG.regulars.find((r) => r.name === regular);
  s.regulars.orders.push({
    id: G.uid(),
    name: cfg.name,
    emoji: cfg.emoji,
    good: cfg.wants,
    qty: G.randInt(cfg.min, cfg.max),
    daysLeft: 3,
  });
}

G.deliverRegular = function (id) {
  const s = G.state;
  const order = s.regulars.orders.find((o) => o.id === id);
  if (!order) return;
  if (G.available(order.good) < order.qty) {
    G.message(`Du har ikke ${order.qty} ${CONFIG.goods[order.good].emoji} endnu`, 'bad');
    return;
  }
  const income = Math.round(G.price(order.good) * order.qty * CONFIG.regularBonus);
  G.takeGoods(order.good, order.qty);
  G.addMoney(income, 'faste kunder');
  s.reputation = Math.min(100, s.reputation + 3);
  s.stats.regularsServed++;
  s.regulars.orders.splice(s.regulars.orders.indexOf(order), 1);
  G.message(`${order.emoji} ${order.name} siger tak! Du fik ${G.fmt(income)}`, 'good');
  G.emit('regularServed');
};

// --- Kontrakter ---
function newContractOffer() {
  const s = G.state;
  const products = G.products();
  if (!products.length) return;
  const good = G.pick(products);
  const cc = CONFIG.contracts;
  const level = G.companyLevel();
  const base = CONFIG.goods[good].basePrice;
  const qty = Math.max(5, Math.round((6 + level * 6) * (base < 60 ? 2 : base < 300 ? 1 : 0.5)));
  const pay = Math.round(base * qty * cc.payFactor);
  s.contracts.offers.push({
    id: G.uid(),
    client: G.pick(CONFIG.contractClients),
    good,
    qty,
    delivered: 0,
    days: G.randInt(cc.minDays, cc.maxDays),
    pay,
    bonus: Math.round(pay * cc.bonusFactor),
    offerDays: 3,
  });
}

// Tilføj en kontrakt direkte (bruges af begivenheder som hasteordrer)
G.addContractOffer = function (offer) {
  G.state.contracts.offers.push({ id: G.uid(), delivered: 0, offerDays: 2, ...offer });
};

G.acceptContract = function (id) {
  const s = G.state;
  const offer = s.contracts.offers.find((o) => o.id === id);
  if (!offer) return;
  if (s.contracts.active.length >= 2) {
    G.message('📜 Du kan højst have 2 kontrakter i gang ad gangen', 'bad');
    return;
  }
  s.contracts.offers.splice(s.contracts.offers.indexOf(offer), 1);
  s.contracts.active.push({ ...offer, daysLeft: offer.days });
  G.message(`📜 Aftale med ${offer.client}: ${G.label(offer.good, offer.qty)} på ${offer.days} dage`, 'good');
};

G.declineContract = function (id) {
  const s = G.state;
  s.contracts.offers = s.contracts.offers.filter((o) => o.id !== id);
};

G.deliverContract = function (id) {
  const s = G.state;
  const c = s.contracts.active.find((x) => x.id === id);
  if (!c) return;
  const n = G.takeGoods(c.good, c.qty - c.delivered);
  if (n <= 0) {
    G.message(`Du har ingen ${CONFIG.goods[c.good].emoji} på lageret`, 'bad');
    return;
  }
  c.delivered += n;
  if (c.delivered >= c.qty) {
    G.addMoney(c.pay + c.bonus, 'kontrakter');
    s.reputation = Math.min(100, s.reputation + 8);
    s.stats.contractsDone++;
    s.contracts.active.splice(s.contracts.active.indexOf(c), 1);
    G.message(`🎉 Kontrakten med ${c.client} er klaret! ${G.fmt(c.pay)} + bonus ${G.fmt(c.bonus)}`, 'good');
    G.emit('contractDone');
  } else {
    G.message(`📦 Leveret ${n}. Mangler ${c.qty - c.delivered} mere`);
  }
};

// Hver morgen
G.customersNewDay = function () {
  const s = G.state;
  missedToday = 0;

  // Faste kunder: en ny dukker op, når man har godt omdømme og laver det de vil have
  s.regulars.nextIn--;
  if (s.regulars.nextIn <= 0) {
    s.regulars.nextIn = CONFIG.regularEveryDays;
    if (s.reputation >= CONFIG.regularReputation) {
      const next = CONFIG.regulars.find((r) => !s.regulars.unlocked.includes(r.name) && s.known.includes(r.wants));
      if (next) {
        s.regulars.unlocked.push(next.name);
        G.message(`${next.emoji} ${next.name} vil gerne være fast kunde hos dig! Se på opslagstavlen 📋`, 'good');
      }
    }
    for (const name of s.regulars.unlocked) {
      if (!s.regulars.orders.some((o) => o.name === name)) newRegularOrder(name);
    }
  }
  for (const o of [...s.regulars.orders]) {
    o.daysLeft--;
    if (o.daysLeft < 0) {
      s.regulars.orders.splice(s.regulars.orders.indexOf(o), 1);
      s.reputation = Math.max(0, s.reputation - 3);
      G.message(`😕 ${o.name} ventede forgæves på sin bestilling`, 'bad');
    }
  }

  // Kontrakter
  if (G.has('contracts')) {
    s.contracts.nextIn--;
    if (s.contracts.nextIn <= 0 && s.contracts.offers.length < CONFIG.contracts.maxOffers) {
      s.contracts.nextIn = CONFIG.contracts.everyDays;
      newContractOffer();
      G.message('📜 Et firma vil lave en stor aftale med dig. Se på opslagstavlen 📋', 'good');
    }
  }
  for (const o of [...s.contracts.offers]) {
    o.offerDays--;
    if (o.offerDays <= 0) s.contracts.offers.splice(s.contracts.offers.indexOf(o), 1);
  }
  for (const c of [...s.contracts.active]) {
    c.daysLeft--;
    if (c.daysLeft < 0) {
      const fine = Math.round(c.pay * CONFIG.contracts.fineFactor);
      s.contracts.active.splice(s.contracts.active.indexOf(c), 1);
      G.addMoney(-fine, 'bøder');
      s.reputation = Math.max(0, s.reputation - 8);
      G.message(`⏰ Du nåede ikke kontrakten med ${c.client}. Bøde: ${G.fmt(fine)}`, 'bad');
    }
  }
};
