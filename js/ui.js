// Alt det man ser oven på 3D-verdenen: penge og dag øverst, næste mål, hvad man bærer,
// teksten for det man kigger på, og menuerne (computeren, opslagstavlen og maskinerne).
// Knapper har data-act="navn" og data-arg="...", og håndteres i ACTIONS nederst.

(function () {
  const $ = (id) => document.getElementById(id);
  const C = CONFIG;

  const COMPUTER_TABS = [
    { id: 'market', name: '📦 Lager & indkøb' },
    { id: 'research', name: '🔬 Forskning' },
    { id: 'staff', name: '👷 Hjælpere' },
    { id: 'bank', name: '🏦 Bank' },
    { id: 'expand', name: '🗺️ Udvidelse' },
    { id: 'goals', name: '🏆 Mål' },
  ];

  let menu = null;          // { kind, tab, arg } når en menu er åben
  let mouseDown = false;
  const lastHtml = {};
  let playing = false;      // Om man er inde i spillet (ikke på start- eller pauseskærmen)

  // Spiller man på en iPad (eller en anden skærm man trykker på)? Se js/touch.js
  const touchMode = () => document.body.classList.contains('touch');

  // Knapperne til iPad vises kun, mens man er inde i spillet
  function showTouchButtons() {
    document.body.classList.toggle('in-game', playing && !menu);
  }

  function setHtml(el, html) {
    if (lastHtml[el.id] === html) return;
    lastHtml[el.id] = html;
    el.innerHTML = html;
  }

  const btn = (text, act, arg = '', { disabled = false, cls = '', title = '' } = {}) =>
    `<button class="${cls}" data-act="${act}" data-arg="${arg}" ${disabled ? 'disabled' : ''} title="${title}">${text}</button>`;
  const recipeText = (cfg) => {
    const side = (list) => Object.entries(list).map(([g, n]) => `${n} ${C.goods[g].emoji}`).join(' + ');
    return `${side(cfg.input)} ➜ ${side(cfg.output)}`;
  };
  const days = (n) => `${n} ${n === 1 ? 'dag' : 'dage'}`;

  // --- Det man altid ser ---
  function renderHud() {
    const s = G.state;
    $('money').textContent = G.fmt(s.money);
    $('money').style.color = s.money < 0 ? '#ff8a80' : '';
    $('day').textContent = s.day;
    $('daybar').style.width = `${(s.dayTime / C.dayLength) * 100}%`;
    $('rep').textContent = `${Math.round(s.reputation)}/100`;
    $('company-title').textContent = C.levels[G.companyLevel()].title;

    const goal = G.nextGoal();
    // På iPad hedder E og R ✋ og ➕ (som knapperne)
    const keyName = (text) => (touchMode() ? text.replace(/\b(tryk|med) E\b/g, '$1 ✋').replace(/\b(tryk|med) R\b/g, '$1 ➕') : text);
    const effects = s.effects.filter((e) => e.text).map((e) => `${e.text} (${days(e.days)})`);
    if (s.adDays > 0) effects.push(`📣 Reklame (${days(s.adDays)})`);
    setHtml($('goal'), (goal
      ? `<div class="goal-title">🎯 ${keyName(goal.text)}</div><div class="tip">💡 ${keyName(goal.tip)}</div><div class="reward">Belønning: ${G.fmt(goal.reward)}</div>`
      : '<div class="goal-title">👑 Alle mål er klaret!</div>')
      + (effects.length ? `<div class="effects">${effects.map((t) => `<div>${t}</div>`).join('')}</div>` : ''));

    const c = s.carry;
    setHtml($('carry'), c
      ? `🤲 Du bærer <b>${c.n} ${C.goods[c.good].emoji} ${C.goods[c.good].name.toLowerCase()}</b> <span class="muted">(max ${G.carryMax()})</span>`
      : '🤲 Tomme hænder');

    const t = G.player.target;
    const p = playing && !menu && t?.prompt ? t.prompt() : null;
    // På iPad står E og R på de store knapper i stedet for i teksten
    const touch = touchMode();
    const html = p
      ? `${p.title ? `<div class="p-title">${p.title}</div>` : ''}${p.e && !touch ? `<div><kbd>E</kbd> ${p.e}</div>` : ''}${p.r && !touch ? `<div><kbd>R</kbd> ${p.r}</div>` : ''}${p.text ? `<div class="muted">${p.text}</div>` : ''}`
      : '';
    setHtml($('prompt'), html);
    $('prompt').classList.toggle('hidden', !html);

    showTouchButtons();
    if (touch) {
      setHtml($('touch-e'), `✋ ${p?.e ?? ''}`);
      $('touch-e').classList.toggle('dim', !p?.e);
      setHtml($('touch-r'), `➕ ${p?.r ?? ''}`);
      $('touch-r').classList.toggle('hidden', !p?.r);
    }
  }

  // --- Menuerne ---
  const PANELS = {
    market() {
      const s = G.state;
      const rows = Object.entries(C.goods)
        .filter(([id, g]) => s.known.includes(id) || (g.raw && (id === 'wood' || G.has('metal'))))
        .map(([id, g]) => {
          const m = s.market[id];
          const hist = m.history.length ? m.history : [g.raw ? G.rawPrice(id) : G.price(id)];
          const max = Math.max(...hist);
          const spark = `<span class="spark">${hist.map((p) => `<span style="height:${Math.max(3, (p / max) * 26)}px"></span>`).join('')}</span>`;
          let price;
          let actions;
          if (g.raw) {
            const p = G.rawPrice(id);
            price = `${G.fmt(p)} <span class="muted">pr. stk.</span>`;
            actions = [10, 50].map((n) => btn(`Køb ${n} (${G.fmt(Math.ceil(p * n))})`, 'buyRaw', `${id}:${n}`, { cls: 'small', disabled: s.money < p * n })).join(' ');
          } else {
            const mood = G.priceMood(id);
            price = `${G.fmt(G.price(id))} <span class="${mood.cls}" style="font-size:14px">${mood.text}</span>`;
            const wp = G.wholesalePrice(id);
            actions = s.stock[id] > 0
              ? `${btn(`Sælg 5 (${G.fmt(wp * Math.min(5, s.stock[id]))})`, 'sellWholesale', `${id}:5`, { cls: 'small blue' })} ${btn('Sælg alle', 'sellWholesale', `${id}:9999`, { cls: 'small grey' })}`
              : '<span class="muted">—</span>';
          }
          const shelf = g.demand > 0 ? G.onShelves(id) : '';
          return `<tr><td class="emoji">${g.emoji}</td><td><b>${g.name}</b></td><td><b>${G.num(s.stock[id])}</b></td><td>${shelf}</td><td>${price}</td><td>${spark}</td><td>${actions}</td></tr>`;
        });
      const used = G.storageUsed();
      const full = used / G.storageMax() > 0.85;
      return `<p class="intro">Råvarer du køber, kommer på pallerne på lageret. Kunderne køber kun det, der står på hylderne i butikken. Grossisten køber varer fra lageret med det samme, men til en lavere pris (${Math.round(C.market.wholesale * 100)}%).</p>
        <div class="card"><b>Lageret:</b> ${used} af ${G.storageMax()} pladser brugt<div class="bar ${full ? 'red' : 'blue'}"><div style="width:${(used / G.storageMax()) * 100}%"></div></div></div><br>
        <table><tr><th></th><th>Vare</th><th>På lager</th><th>På hylder</th><th>Pris i dag</th><th>Sidste dage</th><th></th></tr>${rows.join('')}</table>
        <p class="muted">💡 Priserne ændrer sig hver dag. Sælger du meget af den samme vare, falder prisen. Prøv at lave forskellige ting!</p>`;
    },

    orders() {
      const s = G.state;
      const regulars = s.regulars.orders.map((o) => {
        const have = G.available(o.good);
        const pay = Math.round(G.price(o.good) * o.qty * C.regularBonus);
        return `<div class="card"><div class="row"><span class="big">${o.emoji}</span><div><b>${o.name}</b><div>vil have ${G.label(o.good, o.qty)}</div></div></div>
          <div class="muted" style="margin:6px 0">Betaler ca. ${G.fmt(pay)} · ${days(o.daysLeft)} tilbage · du har ${have}</div>
          ${btn('📦 Lever', 'deliverRegular', o.id, { disabled: have < o.qty, cls: 'green' })}</div>`;
      });
      const regularText = s.regulars.unlocked.length
        ? `Dine faste kunder: ${s.regulars.unlocked.map((n) => C.regulars.find((r) => r.name === n).emoji + ' ' + n).join(', ')}`
        : `Når dit omdømme ⭐ er over ${C.regularReputation}, kommer der faste kunder. De betaler ${Math.round((C.regularBonus - 1) * 100)}% ekstra!`;

      let contracts;
      if (!G.has('contracts') && !s.contracts.offers.length && !s.contracts.active.length) {
        contracts = `<div class="card locked">🔒 Forsk i ${C.research.contracts.emoji} ${C.research.contracts.name} på computeren for at få store ordrer fra firmaer.</div>`;
      } else {
        const offers = s.contracts.offers.map((o) => `<div class="card"><b>${o.client}</b><div style="margin:6px 0">vil have ${G.label(o.good, o.qty)} på <b>${days(o.days)}</b></div>
          <div>💰 ${G.fmt(o.pay)} + bonus ${G.fmt(o.bonus)}</div><div class="muted" style="margin:6px 0">Tilbuddet gælder ${days(o.offerDays)} mere. Når du ikke at levere, koster det en bøde.</div>
          <div class="row">${btn('✅ Sig ja', 'acceptContract', o.id, { cls: 'green' })} ${btn('Nej tak', 'declineContract', o.id, { cls: 'grey small' })}</div></div>`);
        const active = s.contracts.active.map((c) => `<div class="card"><b>📜 ${c.client}</b><div>${G.label(c.good, c.qty)}</div>
          <div class="bar gold"><div style="width:${(c.delivered / c.qty) * 100}%"></div></div>
          <div class="muted">Leveret ${c.delivered}/${c.qty} · ${days(c.daysLeft)} tilbage · du har ${G.available(c.good)}</div><br>
          ${btn(`📦 Lever (${Math.min(G.available(c.good), c.qty - c.delivered)})`, 'deliverContract', c.id, { disabled: G.available(c.good) <= 0, cls: 'green' })}</div>`);
        contracts = `${active.length ? `<h3>I gang</h3><div class="grid">${active.join('')}</div>` : ''}
          ${offers.length ? `<h3>Tilbud</h3><div class="grid">${offers.join('')}</div>` : '<p class="muted">Ingen nye tilbud lige nu. Der kommer snart et.</p>'}`;
      }
      return `<p class="intro">Varer til bestillinger tages fra det du bærer og fra lageret.</p>
        <h3>⭐ Faste kunder</h3><p class="intro">${regularText}</p>
        ${regulars.length ? `<div class="grid">${regulars.join('')}</div>` : ''}
        <h3>📜 Store kontrakter</h3>${contracts}`;
    },

    research() {
      const s = G.state;
      const order = { active: 0, ready: 1, locked: 2, done: 3 };
      const ids = Object.keys(C.research).sort((a, b) => order[G.researchStatus(a)] - order[G.researchStatus(b)]);
      const cards = ids.map((id) => {
        const r = C.research[id];
        const status = G.researchStatus(id);
        let action = '';
        if (status === 'done') action = '<span class="good">✅ Færdig</span>';
        else if (status === 'active') {
          action = `<div class="bar blue"><div style="width:${(s.research.current.progress / r.days) * 100}%"></div></div><span class="muted">I gang…</span>`;
        } else if (status === 'ready') action = btn(`🔬 Start (${G.fmt(r.cost)})`, 'research', id, { disabled: s.money < r.cost || !!s.research.current, cls: 'blue' });
        else action = `🔒 Kræver: ${r.needs.filter((n) => !G.has(n)).map((n) => C.research[n].name).join(', ')}`;
        return `<div class="card ${status === 'locked' ? 'locked' : status === 'done' ? 'done' : ''}">
          <div class="row"><span class="big">${r.emoji}</span><div><b>${r.name}</b><div class="muted">${r.text}</div><div class="muted">⏱️ ${days(r.days)}</div></div></div>
          <div style="margin-top:10px">${action}</div></div>`;
      });
      const lab = s.workers.filter((w) => w.place === 'lab');
      return `<p class="intro">Forskning giver nye maskiner, varer og smarte ting. Sæt hjælpere i laboratoriet for at forske hurtigere. Lige nu: ${lab.length ? lab.map((w) => w.face).join(' ') + ' – ' : ''}fart ×${G.researchSpeed().toFixed(1)}</p>
        <div class="grid">${cards.join('')}</div>`;
    },

    staff() {
      const s = G.state;
      const places = [['', '☕ Holder pause'], ...s.machines.slice().sort((a, b) => a.slot - b.slot).map((m) => [m.id, G.machineName(m)]), ['shop', '🛒 Butikken (fylder hylder)'], ['lab', '🔬 Laboratoriet (forsker)']];
      const stars = (n) => '⭐'.repeat(n);
      const skill = (w) => `${C.skills[w.skill].emoji} ${C.skills[w.skill].name}: ${C.skills[w.skill].text}`;
      const workers = s.workers.map((w) => `<div class="card">
        <div class="row"><span class="big">${w.face}</span><div><b>${w.name}</b> ${stars(w.level)}<div class="muted" style="font-size:15px">${skill(w)}</div></div></div>
        <div class="muted" style="margin:6px 0">Løn: ${G.fmt(w.wage)} om dagen</div>
        <div class="row"><select data-change="assignWorker" data-arg="${w.id}">${places.map(([v, t]) => `<option value="${v}" ${(w.place || '') === v ? 'selected' : ''}>${t}</option>`).join('')}</select>
        ${btn('Fyr', 'fire', w.id, { cls: 'small grey' })}</div></div>`);
      const candidates = s.candidates.map((c) => `<div class="card">
        <div class="row"><span class="big">${c.face}</span><div><b>${c.name}</b> ${stars(c.level)}<div class="muted" style="font-size:15px">${skill(c)}</div></div></div>
        <div style="margin:8px 0">Vil have ${G.fmt(c.wage)} om dagen</div>${btn('👋 Ansæt', 'hire', c.id, { cls: 'green' })}</div>`);
      return `<p class="intro">Hjælpere ved en maskine henter selv råvarer på lageret og bærer de færdige ting tilbage. En hjælper i butikken fylder hylderne. De koster løn hver dag og bliver dygtigere med tiden.</p>
        ${workers.length ? `<div class="grid">${workers.join('')}</div>` : '<p class="muted">Du har ingen hjælpere endnu.</p>'}
        <h2>📋 Vil gerne arbejde hos dig <small>nye om ${days(s.candidatesIn)}</small></h2>
        <div class="grid">${candidates.join('') || '<p class="muted">Ingen lige nu</p>'}</div>`;
    },

    bank() {
      const s = G.state;
      const loans = C.loans.map((l) => {
        const ok = G.loanAvailable(l);
        const back = Math.round(l.amount * (1 + C.loanInterest));
        return `<div class="card ${ok ? '' : 'locked'}"><b>Lån ${G.fmt(l.amount)}</b><div class="muted" style="margin:6px 0">Du betaler ${G.fmt(back)} tilbage over ${C.loanDays} dage</div>
          ${ok ? btn('🏦 Lån', 'loan', l.amount, { disabled: !!s.loan, cls: 'blue' }) : `🔒 ${l.minLevel ? `Kræver at virksomheden er et "${C.levels[l.minLevel].title}"` : 'Kræver forskning i bankforbindelse'}`}</div>`;
      });
      const loanNow = s.loan
        ? `<div class="card"><b>Dit lån</b><div>Du mangler at betale ${G.fmt(s.loan.remaining)} (${G.fmt(s.loan.daily)} om dagen)</div><br>${btn('Betal alt nu', 'repay', '', { disabled: s.money < s.loan.remaining, cls: 'green' })}</div>`
        : '<div class="card muted">Du har ikke noget lån 👍</div>';
      const book = s.ledger.yesterday;
      const entries = Object.entries(book).filter(([, v]) => Math.round(v) !== 0).sort((a, b) => b[1] - a[1]);
      const total = entries.reduce((sum, [, v]) => sum + v, 0);
      const ledger = entries.length
        ? `<table>${entries.map(([k, v]) => `<tr><td>${k[0].toUpperCase() + k.slice(1)}</td><td class="${v >= 0 ? 'good' : 'bad'}" style="text-align:right">${v >= 0 ? '+' : ''}${G.fmt(v)}</td></tr>`).join('')}
           <tr><th>I alt</th><th class="${total >= 0 ? 'good' : 'bad'}" style="text-align:right">${total >= 0 ? '+' : ''}${G.fmt(total)}</th></tr></table>`
        : '<p class="muted">Regnskabet kommer efter din første hele dag.</p>';
      return `<div class="grid">
          <div class="card"><h3>💸 Faste udgifter hver dag</h3><div>🏠 Husleje: ${G.fmt(G.rentPerDay())}</div><div>👷 Løn: ${G.fmt(G.wages())}</div>${s.loan ? `<div>🏦 Lån: ${G.fmt(s.loan.daily)}</div>` : ''}</div>
          <div class="card"><h3>🐷 Opsparing: ${G.fmt(s.savings)}</h3><div class="muted">Du får ${Math.round(C.savingsInterest * 100)}% i renter hver dag</div><br>
            <div class="row">${btn('Sæt 100 ind', 'deposit', 100, { cls: 'small green', disabled: s.money < 100 })} ${btn('Sæt 500 ind', 'deposit', 500, { cls: 'small green', disabled: s.money < 500 })} ${btn('Hæv alt', 'withdraw', '', { cls: 'small grey', disabled: s.savings <= 0 })}</div></div>
          <div class="card"><h3>📣 Reklame</h3><div class="muted">${Math.round((C.adBoost - 1) * 100)}% flere kunder i ${days(C.adDays)}${s.adDays ? ` (${days(s.adDays)} tilbage)` : ''}</div><br>${btn(`Køb reklame (${G.fmt(C.adPrice)})`, 'ad', '', { disabled: s.money < C.adPrice })}</div>
        </div>
        <h2>🏦 Lån</h2><p class="intro">Et lån giver penge nu, men du skal betale lidt mere tilbage. Brug det til noget, der tjener penge, fx en ny maskine.</p>
        <div class="grid">${loanNow}${loans.join('')}</div>
        <h2>📒 Regnskab for i går <small>virksomheden er ${G.fmt(G.companyValue())} værd</small></h2>${ledger}`;
    },

    expand() {
      const s = G.state;
      const slotPrice = G.slotUpgradePrice();
      const storagePrice = G.storageUpgradePrice();
      const cities = C.cities.map((c) => {
        const owned = s.cities.includes(c.id);
        const ok = !c.needs || G.has(c.needs);
        return `<div class="card ${owned ? 'done' : ok ? '' : 'locked'}"><div class="row"><span class="big">${c.emoji}</span><div><b>${c.name}</b>
          <div class="muted">Kunder: ×${c.customers}${c.rent ? ` · husleje ${G.fmt(c.rent)}/dag` : ''}${c.favorite ? ` · elsker ${C.goods[c.favorite].emoji}` : ''}</div></div></div><br>
          ${owned ? '<span class="good">✅ Du har en butik her</span>' : ok ? btn(`🏪 Åbn butik (${G.fmt(c.price)})`, 'city', c.id, { disabled: s.money < c.price, cls: 'green' }) : `🔒 Kræver forskning i ${C.research[c.needs].name.toLowerCase()}`}</div>`;
      });
      const level = G.companyLevel();
      return `<div class="grid">
          <div class="card"><h3>🏭 Større værksted</h3><div class="muted">Plads til ${G.slotsMax()} maskiner. Hver udvidelse låser ${C.slotsPerUpgrade} pladser op (lidt højere husleje)</div><br>
            ${slotPrice ? btn(`Udvid (${G.fmt(slotPrice)})`, 'slots', '', { disabled: s.money < slotPrice, cls: 'green' }) : '<span class="good">✅ Så stort som muligt</span>'}</div>
          <div class="card"><h3>📦 Større lager</h3><div class="muted">Plads til ${G.storageMax()} ting. Byg en lagerhal = +${C.storagePerUpgrade} pladser</div><br>
            ${storagePrice ? btn(`Byg (${G.fmt(storagePrice)})`, 'storage', '', { disabled: s.money < storagePrice, cls: 'green' }) : '<span class="good">✅ Så stort som muligt</span>'}</div>
          <div class="card"><h3>🏢 Din virksomhed</h3><div>${C.levels[level].title}</div><div class="muted">Tjent i alt: ${G.fmt(s.totalEarned)}</div><div class="muted">Værdi: ${G.fmt(G.companyValue())}</div></div>
        </div>
        <h2>🏙️ Butikker i andre byer</h2><p class="intro">En butik i en ny by giver mange flere kunder.</p><div class="grid">${cities.join('')}</div>`;
    },

    goals() {
      const s = G.state;
      const next = G.nextGoal();
      const rows = G.goals.map((g) => {
        const done = s.goalsDone.includes(g.id);
        return `<tr class="${done ? 'done' : ''}"><td>${done ? '✅' : g === next ? '🎯' : '⬜'}</td><td><b>${g.text}</b>${g === next ? `<div class="muted">💡 ${g.tip}</div>` : ''}</td><td>${G.fmt(g.reward)}</td></tr>`;
      });
      const level = G.companyLevel();
      const levels = C.levels.map((l, i) => `<tr class="${level >= i ? 'done' : ''}"><td>${level >= i ? '✅' : '⬜'}</td><td>${l.title}</td><td>${G.fmt(l.earned)} tjent</td></tr>`);
      return `<h2>🏆 Mål <small>${s.goalsDone.length}/${G.goals.length} klaret</small></h2>
        <table><tr><th></th><th>Mål</th><th>Belønning</th></tr>${rows.join('')}</table>
        <h2>🏢 Fra værksted til imperium <small>tjent i alt ${G.fmt(s.totalEarned)}</small></h2><table>${levels.join('')}</table>
        <h2>📜 Det skete</h2><div class="card log">${s.log.slice(0, 15).map((l) => `<div><small>Dag ${l.day}</small> ${l.text}</div>`).join('') || '<div class="muted">Intet endnu</div>'}</div>`;
    },

    machine(id) {
      const s = G.state;
      const m = s.machines.find((x) => x.id === id);
      if (!m) return '<p>Maskinen er væk.</p>';
      const cfg = C.machines[m.type];
      const worker = G.workerAt(m.id);
      const options = ['<option value="">— Ingen hjælper —</option>', ...s.workers.map((w) =>
        `<option value="${w.id}" ${worker === w ? 'selected' : ''}>${w.face} ${w.name} (${C.skills[w.skill].name.toLowerCase()})</option>`)];
      const canUpgrade = m.level < C.maxMachineLevel;
      const list = (buf) => Object.entries(buf).filter(([, n]) => n > 0).map(([g, n]) => G.label(g, n)).join(', ') || 'intet';
      return `<div class="card">
          <div class="row"><span class="big">${cfg.emoji}</span><div><b>${cfg.name}</b> <span class="muted">niveau ${m.level}</span><div class="recipe">${recipeText(cfg)} · ${(cfg.time / G.machineSpeed(m)).toFixed(1)} sek.</div></div></div>
          <p>${m.status}</p>
          <div>📥 Inde i maskinen: ${list(m.inBuf)}</div>
          <div>📤 Færdige: ${list(m.outBuf)}</div>
        </div><br>
        <div class="grid">
          <div class="card"><h3>👷 Hjælper</h3><div class="muted" style="margin-bottom:8px">En hjælper henter selv råvarer og bærer de færdige ting på lager.</div>
            <select data-change="assignMachine" data-arg="${m.id}">${options.join('')}</select>
            ${s.workers.length ? '' : '<div class="muted" style="margin-top:6px">Ansæt hjælpere på computeren 💻</div>'}</div>
          <div class="card"><h3>⬆️ Hurtigere</h3><div class="muted" style="margin-bottom:8px">Hvert niveau gør maskinen ${Math.round(C.machineUpgradeSpeed * 100)}% hurtigere.</div>
            ${canUpgrade ? btn(`Opgrader (${G.fmt(G.upgradeCost(m))})`, 'upgrade', m.id, { cls: 'green', disabled: s.money < G.upgradeCost(m) }) : '<span class="good">⭐ Højeste niveau</span>'}</div>
          <div class="card"><h3>💰 Sælg</h3><div class="muted" style="margin-bottom:8px">Du får halv pris tilbage.</div>${btn('Sælg maskinen', 'sellMachine', m.id, { cls: 'grey' })}</div>
        </div>`;
    },

    buyMachine(slot) {
      const s = G.state;
      const items = Object.entries(C.machines).map(([id, cfg]) => {
        const ok = G.canBuyMachine(id);
        return `<div class="card ${ok ? '' : 'locked'}">
          <div class="row"><span class="big">${cfg.emoji}</span><div><b>${cfg.name}</b><div class="recipe">${recipeText(cfg)}</div><div class="muted">Tager ${cfg.time} sek.</div></div></div>
          <div style="margin-top:10px">${ok
            ? btn(`Køb (${G.fmt(cfg.price)})`, 'buyMachine', `${id}:${slot}`, { disabled: s.money < cfg.price, cls: 'green' })
            : `🔒 Kræver forskning: ${C.research[cfg.research].emoji} ${C.research[cfg.research].name}`}</div>
        </div>`;
      });
      return `<p class="intro">Vælg hvilken maskine der skal stå på plads ${Number(slot) + 1}.</p><div class="grid">${items.join('')}</div>`;
    },
  };

  const MENU_TITLES = {
    computer: '💻 Computeren',
    orders: '📋 Opslagstavlen',
    machine: '⚙️ Maskinen',
    buyMachine: '🛒 Køb en maskine',
  };

  function renderMenu(force) {
    if (!menu) return;
    if (!force && (mouseDown || document.activeElement?.tagName === 'SELECT')) return;
    const tabs = menu.kind === 'computer'
      ? `<nav class="tabs">${COMPUTER_TABS.map((t) => `<button class="${menu.tab === t.id ? 'active' : ''}" data-act="tab" data-arg="${t.id}">${t.name}</button>`).join('')}</nav>`
      : '';
    setHtml($('menu-head'), `<div class="menu-top"><h1>${MENU_TITLES[menu.kind]}</h1><div class="menu-money">💰 ${G.fmt(G.state.money)}</div>${btn('✖ Luk <small>(E)</small>', 'closeMenu', '', { cls: 'grey' })}</div>${tabs}`);
    const panel = menu.kind === 'computer' ? PANELS[menu.tab]() : PANELS[menu.kind](menu.arg);
    setHtml($('menu-body'), panel);
  }

  // --- Knapper ---
  const ACTIONS = {
    tab: (id) => { menu.tab = id; $('menu-body').scrollTop = 0; },
    closeMenu: () => G.ui.closeMenu(true),
    buyMachine: (arg) => {
      const [type, slot] = arg.split(':');
      if (G.buyMachine(type, Number(slot))) G.ui.closeMenu(true);
    },
    upgrade: (id) => G.upgradeMachine(id),
    sellMachine: (id) => {
      if (confirm('Vil du sælge maskinen for halv pris?')) {
        G.sellMachine(id);
        G.ui.closeMenu(true);
      }
    },
    buyRaw: (arg) => { const [g, n] = arg.split(':'); G.buyRaw(g, Number(n)); },
    sellWholesale: (arg) => { const [g, n] = arg.split(':'); G.sellWholesale(g, Number(n)); },
    deliverRegular: (id) => G.deliverRegular(id),
    acceptContract: (id) => G.acceptContract(id),
    declineContract: (id) => G.declineContract(id),
    deliverContract: (id) => G.deliverContract(id),
    research: (id) => G.startResearch(id),
    hire: (id) => G.hire(id),
    fire: (id) => { if (confirm('Vil du virkelig fyre hjælperen?')) G.fire(id); },
    loan: (amount) => G.takeLoan(Number(amount)),
    repay: () => G.repayLoan(),
    deposit: (n) => G.deposit(Number(n)),
    withdraw: () => G.withdraw(G.state.savings),
    ad: () => G.buyAd(),
    slots: () => G.buySlots(),
    storage: () => G.buyStorage(),
    city: (id) => G.buyCity(id),
    reset: () => { if (confirm('Vil du virkelig starte helt forfra? Alt forsvinder.')) G.reset(); },
    choose: (i) => {
      G.choose(G.state.pendingChoice.options[Number(i)]);
      $('modal').classList.add('hidden');
      lockMouse();
    },
    players: () => showPlayers(),
    back: () => showScreen(paused),
    switchPlayer: (id) => {
      if (id === G.saves.active.id) showScreen(paused);
      else G.saves.switchTo(id);
    },
    addPlayer: () => {
      const name = prompt('Hvad hedder den nye spiller?')?.trim();
      if (name) G.saves.addPlayer(name.slice(0, 20));
    },
    renamePlayer: () => {
      const name = prompt('Nyt navn:', G.saves.active.name)?.trim();
      if (name) G.saves.rename(name.slice(0, 20));
      showPlayers();
    },
    exportFile: () => G.saves.exportFile(),
    importFile: () => G.saves.importFile(),
    play: () => {
      G.state.seenIntro = true;
      lockMouse();
    },
  };

  const CHANGES = {
    assignMachine: (machineId, workerId) => {
      const current = G.workerAt(machineId);
      if (current) current.place = null;
      if (workerId) G.assign(workerId, machineId);
    },
    assignWorker: (workerId, place) => G.assign(workerId, place),
  };

  // --- Start, pause og mus ---
  const canvas = () => $('game');
  let testMode = false;

  function lockMouse() {
    $('screen').classList.add('hidden');
    playing = true;
    G.player.clearKeys();
    showTouchButtons();
    // På en iPad er der ingen mus at låse
    if (testMode || touchMode()) return;
    try {
      const p = canvas().requestPointerLock();
      p?.catch?.(() => {});
    } catch {
      // Musen kan ikke låses: man kan stadig kigge rundt ved at trække med musen
    }
  }

  let paused = false;   // Om skærmen er pauseskærmen (ellers startskærmen)
  function showScreen(isPause) {
    paused = isPause;
    playing = false;
    showTouchButtons();
    const s = G.state;
    $('screen').classList.remove('hidden');
    setHtml($('screen-box'), `
      <h1>🏭 Fra værksted til imperium</h1>
      ${paused ? '<p class="big-text">⏸️ Pause</p>' : `<p class="big-text">${s.seenIntro ? 'Velkommen tilbage!' : 'Du har fået dit eget lille værksted!'}</p>
        <p>Lav ting på maskinerne, stil dem på hylderne i butikken, og sælg dem til kunderne. Tjen penge, køb flere maskiner, ansæt hjælpere og byg et <b>imperium</b>! 👑</p>`}
      ${touchMode() ? `<div class="keys">
        <div>🕹️ Venstre side: gå</div>
        <div>👆 Træk i højre side: kig rundt</div>
        <div>🏃 Træk joysticket helt ud: løb</div>
        <div>✋ Tag, læg, brug</div>
        <div>➕ Køb mere / mere info</div>
        <div>⏸️ Pause</div>
      </div>` : `<div class="keys">
        <div><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> Gå</div>
        <div>🖱️ Kig rundt</div>
        <div><kbd>Shift</kbd> Løb</div>
        <div><kbd>E</kbd> Tag, læg, brug</div>
        <div><kbd>R</kbd> Køb mere / mere info</div>
        <div><kbd>Esc</kbd> Pause</div>
      </div>`}
      <div class="options">${btn(paused ? '▶ Fortsæt' : '▶ Spil!', 'play', '', { cls: 'green huge' })}</div>
      <p class="muted" style="margin-top:16px">👤 Nu spiller: <b>${G.saves.active.name}</b></p>
      <div class="row center">
        ${btn('👤 Skift spiller', 'players', '', { cls: 'small blue' })}
        ${btn('📤 Gem spillet som fil', 'exportFile', '', { cls: 'small blue' })}
        ${btn('📥 Hent spil fra fil', 'importFile', '', { cls: 'small blue' })}
        ${paused ? btn('🗑️ Start forfra', 'reset', '', { cls: 'small grey' }) : ''}
      </div>`);
  }

  // Siden hvor man vælger, hvem der spiller
  function showPlayers() {
    const list = G.saves.players.map((p) => {
      const info = G.saves.info(p);
      const me = p.id === G.saves.active.id;
      return btn(`${me ? '✅' : '▶'} ${p.name} ${info ? `(dag ${info.day}, ${G.fmt(info.money)})` : '(nyt spil)'}`, 'switchPlayer', p.id, { cls: me ? 'green' : '' });
    });
    setHtml($('screen-box'), `<h1>👤 Hvem spiller?</h1>
      <p>Hver spiller har sit eget værksted.</p>
      <div class="options">${list.join('')}</div>
      <div class="row center" style="margin-top:16px">
        ${btn('➕ Ny spiller', 'addPlayer', '', { cls: 'small blue' })}
        ${btn(`✏️ Skift navn på ${G.saves.active.name}`, 'renamePlayer', '', { cls: 'small blue' })}
        ${btn('⬅ Tilbage', 'back', '', { cls: 'small grey' })}
      </div>`);
  }

  function showChoice() {
    const c = G.state.pendingChoice;
    if (document.pointerLockElement) document.exitPointerLock();
    $('modal').innerHTML = `<div class="dialog"><h2>${c.title}</h2><p>${c.text}</p><div class="options">${c.options.map((o, i) => btn(o.text, 'choose', i, { cls: i ? 'grey' : '' })).join('')}</div></div>`;
    $('modal').classList.remove('hidden');
  }

  G.ui = {
    // Står spillet stille? (menu, valg eller pause)
    get paused() { return !playing || !!menu || !!G.state.pendingChoice; },
    get menuOpen() { return !!menu; },

    init() {
      document.addEventListener('mousedown', () => { mouseDown = true; });
      document.addEventListener('mouseup', () => { mouseDown = false; });
      document.addEventListener('click', (e) => {
        const el = e.target.closest('[data-act]');
        if (!el || el.disabled) return;
        ACTIONS[el.dataset.act]?.(el.dataset.arg, el);
        renderMenu(true);
      });
      document.addEventListener('change', (e) => {
        const el = e.target.closest('[data-change]');
        if (!el) return;
        CHANGES[el.dataset.change]?.(el.dataset.arg, el.value);
        el.blur();
        renderMenu(true);
      });
      canvas().addEventListener('click', () => {
        if (playing && !menu && !document.pointerLockElement && !testMode) lockMouse();
      });
      // Skifter man til en anden app på iPad'en, gemmes spillet, og det holder pause
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden || G.resetting) return;
        G.save();
        if (playing && !menu) showScreen(true);
      });
      document.addEventListener('pointerlockchange', () => {
        if (!document.pointerLockElement && playing && !menu && !G.state.pendingChoice) {
          G.save();
          showScreen(true);
        }
      });
      addEventListener('keydown', (e) => {
        if (menu && (e.code === 'KeyE' || e.code === 'Escape')) {
          e.preventDefault();
          G.ui.closeMenu(e.code === 'KeyE');
        } else if (e.code === 'Escape' && playing && !menu) {
          if (document.pointerLockElement) document.exitPointerLock();
          else showScreen(true);
        }
      });
      showScreen(false);
    },

    openMenu(kind, arg) {
      if (kind === 'computer') menu = { kind, tab: arg || menu?.tab || 'market' };
      else menu = { kind, arg };
      $('menu').classList.remove('hidden');
      $('menu-body').scrollTop = 0;
      showTouchButtons();
      if (document.pointerLockElement) document.exitPointerLock();
      lastHtml['menu-head'] = lastHtml['menu-body'] = null;
      renderMenu(true);
      V.sound?.('open');
    },

    closeMenu(backToGame) {
      if (!menu) return;
      menu = null;
      $('menu').classList.add('hidden');
      G.player.clearKeys();
      if (backToGame) lockMouse();
      else showScreen(true);
    },

    render(force = false) {
      if (G.state.pendingChoice && playing && $('modal').classList.contains('hidden')) showChoice();
      renderHud();
      renderMenu(force);
    },

    toast(text, type = 'info') {
      const box = $('toasts');
      const el = document.createElement('div');
      el.className = `toast ${type}`;
      el.textContent = text;
      box.appendChild(el);
      while (box.children.length > 4) box.firstChild.remove();
      setTimeout(() => el.remove(), type === 'goal' ? 6000 : 4500);
    },

    // "+30 kr" der flyver op, der hvor kunden betaler (eller ved pengene øverst)
    floatMoney(amount, at) {
      const el = document.createElement('div');
      el.className = 'float-money';
      el.textContent = `+${G.fmt(amount)}`;
      let x;
      let y;
      if (at && V.camera) {
        const v = new THREE.Vector3(at.x, 2.2, at.z).project(V.camera);
        if (v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1) {
          x = (v.x + 1) / 2 * innerWidth;
          y = (1 - v.y) / 2 * innerHeight;
        }
      }
      if (x === undefined) {
        const r = $('money').getBoundingClientRect();
        x = r.left + Math.random() * 30;
        y = r.bottom + 4;
      }
      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
      document.body.appendChild(el);
      setTimeout(() => el.remove(), 1300);
    },

    celebrate() {
      V.sound?.('fanfare');
      for (let i = 0; i < 24; i++) {
        const el = document.createElement('div');
        el.className = 'confetti';
        el.textContent = G.pick(['🎉', '⭐', '🎊', '💰', '🏆']);
        el.style.left = `${Math.random() * 100}vw`;
        el.style.animationDelay = `${Math.random() * 0.5}s`;
        document.body.appendChild(el);
        setTimeout(() => el.remove(), 2500);
      }
    },

    // Pause-knappen på iPad
    pause() {
      if (!playing || menu) return;
      G.save();
      showScreen(true);
    },

    // Til test i et browservindue, hvor musen ikke kan låses
    playWithoutMouseLock() {
      testMode = true;
      lockMouse();
    },
  };
})();
