// Tilfældige begivenheder: sker hver 2.-4. dag. Nogle giver et valg.
// Nye begivenheder tilføjes bare i listen. can() siger om den kan ske lige nu.

function addEffect(effect) {
  G.state.effects.push(effect);
}

const EVENTS = [
  {
    id: 'storm',
    can: (s) => s.known.includes('wood'),
    run() {
      addEffect({ type: 'rawPrice', good: 'wood', factor: 2, days: 3, text: '🌪️ Træ er dyrt' });
      G.message('🌪️ En storm har væltet skoven! Træ koster det dobbelte i 3 dage', 'bad');
    },
  },
  {
    id: 'oreShortage',
    can: (s) => s.known.includes('ore'),
    run() {
      addEffect({ type: 'rawPrice', good: 'ore', factor: 1.8, days: 3, text: '⛏️ Jernmalm er dyrt' });
      G.message('⛏️ Minen er lukket! Jernmalm er meget dyrere i 3 dage', 'bad');
    },
  },
  {
    id: 'rush',
    can: (s) => G.products().length > 0,
    run() {
      const good = G.pick(G.products());
      const base = CONFIG.goods[good].basePrice;
      const qty = Math.max(3, Math.round(150 / base) + G.randInt(1, 4));
      G.addContractOffer({ client: '⚡ Hasteordre', good, qty, days: 2, pay: base * qty * 2, bonus: base * qty });
      G.message(`⚡ Hasteordre! Nogen vil have ${G.label(good, qty)} på 2 dage – og betaler dobbelt. Se på opslagstavlen 📋`, 'good');
    },
  },
  {
    id: 'competitor',
    can: (s) => G.products().length > 0,
    run() {
      const good = G.pick(G.products());
      addEffect({ type: 'price', good, factor: 0.7, days: 4, text: `😠 Konkurrent sælger billige ${CONFIG.goods[good].name.toLowerCase()}` });
      G.message(`😠 En konkurrent sælger billige ${G.label(good)}. Prisen falder i 4 dage. Lav noget andet imens!`, 'bad');
    },
  },
  {
    id: 'trend',
    can: (s) => G.products().length > 0,
    run() {
      const good = G.pick(G.products());
      addEffect({ type: 'price', good, factor: 1.5, days: 4, text: `📈 ${CONFIG.goods[good].name} er moderne` });
      addEffect({ type: 'demand', good, factor: 2, days: 4, text: '' });
      G.message(`📈 ${G.label(good)} er blevet moderne! Højere pris og flere kunder i 4 dage`, 'good');
    },
  },
  {
    id: 'fair',
    can: () => true,
    run() {
      addEffect({ type: 'customers', factor: 2, days: 2, text: '🎪 Marked i byen' });
      G.message('🎪 Der er marked i byen! Dobbelt så mange kunder i 2 dage', 'good');
    },
  },
  {
    id: 'breakdown',
    can: (s) => s.machines.length >= 2,
    run() {
      const m = G.pick(G.state.machines);
      const cfg = CONFIG.machines[m.type];
      const cost = Math.round(cfg.price * 0.2);
      G.state.pendingChoice = {
        title: `🔧 ${cfg.name} er gået i stykker!`,
        text: 'Hvad vil du gøre?',
        options: [
          { text: `Reparer nu (${G.fmt(cost)})`, action: 'repairNow', machine: m.id, cost },
          { text: 'Lad den stå i 2 dage (gratis)', action: 'repairWait', machine: m.id },
        ],
      };
    },
  },
  {
    id: 'gift',
    can: (s) => s.day < 20,
    run() {
      G.addMoney(100, 'gaver');
      G.message('🎁 Bedstemor kom forbi og gav dig 100 kr til firmaet!', 'good');
    },
  },
  {
    id: 'investor',
    can: () => G.companyLevel() >= 2,
    run() {
      const amount = 1000 + G.companyLevel() * 1000;
      G.state.pendingChoice = {
        title: '🤵 En investor vil købe sig ind',
        text: `Du får ${G.fmt(amount)} nu, men investoren vil have 10% af det du sælger i 5 dage.`,
        options: [
          { text: 'Ja tak!', action: 'investorYes', amount },
          { text: 'Nej tak', action: 'nothing' },
        ],
      };
    },
  },
];

// Et valg fra en begivenhed
G.choose = function (option) {
  const s = G.state;
  s.pendingChoice = null;
  if (option.action === 'repairNow') {
    if (!G.pay(option.cost, 'reparation')) {
      G.choose({ action: 'repairWait', machine: option.machine });
      return;
    }
    G.message('🔧 Maskinen er repareret!', 'good');
  } else if (option.action === 'repairWait') {
    const m = s.machines.find((x) => x.id === option.machine);
    if (m) m.brokenDays = 2;
    G.message('🔧 Maskinen holder pause i 2 dage');
  } else if (option.action === 'investorYes') {
    G.addMoney(option.amount, 'investor');
    addEffect({ type: 'investor', factor: 0.9, days: 5, text: '🤵 Investoren får 10%' });
    G.message(`🤵 Du fik ${G.fmt(option.amount)} af investoren`, 'good');
  }
};

G.eventsNewDay = function () {
  const s = G.state;
  // Effekter løber ud
  for (const e of [...s.effects]) {
    e.days--;
    if (e.days <= 0) s.effects.splice(s.effects.indexOf(e), 1);
  }
  for (const m of s.machines) if (m.brokenDays > 0) m.brokenDays--;

  s.nextEventIn--;
  if (s.nextEventIn > 0 || s.pendingChoice) return;
  const [min, max] = CONFIG.eventEveryDays;
  s.nextEventIn = G.randInt(min, max);
  const possible = EVENTS.filter((e) => e.can(s));
  if (possible.length) G.pick(possible).run();
};
