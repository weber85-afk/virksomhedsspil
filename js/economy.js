// Økonomi og udvidelse: husleje, løn, lån, opsparing, reklame, lagerhal,
// større værksted og nye byer.

G.rentPerDay = function () {
  const s = G.state;
  let rent = CONFIG.rent + G.slotsMax() * CONFIG.rentPerSlot;
  for (const id of s.cities) rent += CONFIG.cities.find((c) => c.id === id).rent;
  return rent;
};

G.companyLevel = function () {
  const earned = G.state.totalEarned;
  let level = 0;
  CONFIG.levels.forEach((l, i) => { if (earned >= l.earned) level = i; });
  return level;
};

// Virksomhedens værdi: penge + maskiner + lager + opsparing - lån
G.companyValue = function () {
  const s = G.state;
  let value = s.money + s.savings - (s.loan?.remaining ?? 0);
  for (const m of s.machines) value += CONFIG.machines[m.type].price * 0.5 * m.level;
  for (const [id, n] of Object.entries(s.stock)) value += n * CONFIG.goods[id].basePrice * 0.5;
  return Math.round(value);
};

// --- Lån ---
G.loanAvailable = (loan) => (!loan.needs || G.has(loan.needs)) && (!loan.minLevel || G.companyLevel() >= loan.minLevel);

G.takeLoan = function (amount) {
  const s = G.state;
  if (s.loan) {
    G.message('🏦 Du skal betale dit lån tilbage, før du kan låne igen', 'bad');
    return;
  }
  const total = Math.round(amount * (1 + CONFIG.loanInterest));
  s.loan = { amount, remaining: total, daily: Math.ceil(total / CONFIG.loanDays) };
  G.addMoney(amount, 'lån');
  G.message(`🏦 Du lånte ${G.fmt(amount)}. Du betaler ${G.fmt(s.loan.daily)} tilbage hver dag`, 'good');
};

G.repayLoan = function () {
  const s = G.state;
  if (!s.loan) return;
  if (!G.pay(s.loan.remaining, 'lån')) return;
  s.loan = null;
  G.message('🏦 Lånet er betalt helt tilbage!', 'good');
};

// --- Opsparing ---
G.deposit = function (amount) {
  const s = G.state;
  amount = Math.min(amount, Math.floor(s.money));
  if (amount <= 0) return;
  G.addMoney(-amount, 'opsparing');
  s.savings += amount;
};
G.withdraw = function (amount) {
  const s = G.state;
  amount = Math.min(amount, s.savings);
  if (amount <= 0) return;
  s.savings -= amount;
  G.addMoney(amount, 'opsparing');
};

// --- Investeringer ---
G.buyAd = function () {
  if (!G.pay(CONFIG.adPrice, 'reklame')) return;
  G.state.adDays += CONFIG.adDays;
  G.message(`📣 Reklamen kører i ${CONFIG.adDays} dage: flere kunder!`, 'good');
};

G.storageUpgradePrice = () => CONFIG.storageUpgrades[G.state.storageUpgrades];
G.buyStorage = function () {
  const price = G.storageUpgradePrice();
  if (!price || !G.pay(price, 'udvidelse')) return;
  G.state.storageUpgrades++;
  G.message(`📦 Lagerhallen er større: plads til ${G.storageMax()} ting`, 'good');
};

G.slotUpgradePrice = () => CONFIG.slotUpgrades[G.state.slotUpgrades];
G.buySlots = function () {
  const price = G.slotUpgradePrice();
  if (!price || !G.pay(price, 'udvidelse')) return;
  G.state.slotUpgrades++;
  G.message(`🏭 Værkstedet er udvidet: plads til ${G.slotsMax()} maskiner`, 'good');
  G.emit('expanded');
};

G.buyCity = function (id) {
  const city = CONFIG.cities.find((c) => c.id === id);
  if (!city || G.state.cities.includes(id)) return;
  if (city.needs && !G.has(city.needs)) return;
  if (!G.pay(city.price, 'udvidelse')) return;
  G.state.cities.push(id);
  G.message(`${city.emoji} Du har åbnet en butik i ${city.name}! Flere kunder`, 'good');
  G.emit('cityOpened', { id });
};

// --- Hver dag ---
G.economyNewDay = function () {
  const s = G.state;
  s.ledger.yesterday = s.ledger.today;
  s.ledger.today = {};

  G.addMoney(-G.rentPerDay(), 'husleje');
  // Løn betales kun med de penge, der er. Så kan gælden ikke vokse sig kæmpestor
  const wages = Math.min(G.wages(), Math.max(0, s.money));
  if (wages < G.wages()) G.message('😬 Der var ikke penge nok til al lønnen. Sælg noget, eller køb billigere ind!', 'bad');
  G.addMoney(-wages, 'løn');
  if (s.loan) {
    const pay = Math.min(s.loan.daily, s.loan.remaining);
    G.addMoney(-pay, 'lån');
    s.loan.remaining -= pay;
    if (s.loan.remaining <= 0) {
      s.loan = null;
      G.message('🏦 Lånet er betalt tilbage!', 'good');
    }
  }
  if (s.savings > 0) {
    const interest = Math.floor(s.savings * CONFIG.savingsInterest);
    s.savings += interest;
    if (interest) s.ledger.today.renter = interest;
  }
  if (s.adDays > 0) s.adDays--;

  // Banken hjælper, hvis man er løbet tør for penge (ingen game over)
  if (s.money < CONFIG.rescueMoney && !s.loan) {
    G.takeLoan(500);
    G.message('🏦 Banken hjalp dig med et lån på 500 kr. Prøv at tjene flere penge end du bruger!', 'bad');
  }
};
