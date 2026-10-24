// Medarbejdere: ansæt, sæt dem til en maskine, i butikken eller i laboratoriet.
// De koster løn hver dag og bliver dygtigere med tiden.

function makeCandidate() {
  const sc = CONFIG.staff;
  const skill = G.pick(Object.keys(CONFIG.skills));
  const level = Math.random() < 0.25 ? 2 : 1;
  // Et navn som ingen andre hjælpere har
  const used = [...G.state.workers, ...G.state.candidates].map((w) => w.name);
  const free = CONFIG.firstNames.filter((n) => !used.includes(n));
  return {
    id: 'w' + G.uid(),
    name: G.pick(free.length ? free : CONFIG.firstNames),
    face: G.pick(CONFIG.faces),
    skill,
    level,
    wage: G.randInt(sc.minWage, sc.maxWage - 15) + (level - 1) * 12,
    days: 0,
    place: null,
    carry: null,   // Det hjælperen bærer lige nu
  };
}

G.refreshCandidates = function () {
  const s = G.state;
  s.candidates = [];
  for (let i = 0; i < CONFIG.staff.candidates; i++) s.candidates.push(makeCandidate());
  s.candidatesIn = 2;
};

G.hire = function (id) {
  const s = G.state;
  const c = s.candidates.find((x) => x.id === id);
  if (!c) return;
  if (s.money < c.wage) {
    G.message('💸 Du skal have penge nok til mindst én dags løn', 'bad');
    return;
  }
  s.candidates.splice(s.candidates.indexOf(c), 1);
  s.workers.push(c);
  s.stats.hired++;
  // Sæt den nye medarbejder til at arbejde et sted, der passer
  const free = s.machines.find((m) => !G.workerAt(m.id));
  if (c.skill === 'seller' && !G.workerAt('shop')) c.place = 'shop';
  else if (c.skill === 'researcher') c.place = 'lab';
  else if (free) c.place = free.id;
  else if (!G.workerAt('shop')) c.place = 'shop';
  G.message(`👋 Velkommen til ${c.face} ${c.name}! ${c.place ? 'Hjælperen går i gang med det samme' : 'Vælg på computeren, hvor hjælperen skal arbejde'}`, 'good');
  G.emit('hired');
};

G.fire = function (id) {
  const s = G.state;
  const w = s.workers.find((x) => x.id === id);
  if (!w) return;
  if (w.carry) s.stock[w.carry.good] += w.carry.n;
  s.workers.splice(s.workers.indexOf(w), 1);
  G.message(`${w.face} ${w.name} har fået et nyt job et andet sted`);
};

// place: et maskine-id, 'shop', 'lab' eller null (holder pause)
G.assign = function (workerId, place) {
  const s = G.state;
  const w = s.workers.find((x) => x.id === workerId);
  if (!w) return;
  // Kun én medarbejder pr. maskine: den gamle flytter væk
  if (place && place !== 'shop' && place !== 'lab') {
    const other = G.workerAt(place);
    if (other && other !== w) other.place = null;
  }
  w.place = place || null;
};

G.wages = () => G.state.workers.reduce((sum, w) => sum + w.wage, 0);

G.staffNewDay = function () {
  const s = G.state;
  s.candidatesIn--;
  if (s.candidatesIn <= 0 || !s.candidates.length) G.refreshCandidates();
  for (const w of s.workers) {
    if (!w.place) continue;
    w.days++;
    if (w.days >= CONFIG.staff.daysToLevel * w.level && w.level < CONFIG.staff.maxLevel) {
      w.level++;
      w.wage += CONFIG.staff.levelWage;
      G.message(`🎓 ${w.face} ${w.name} er blevet dygtigere (niveau ${w.level})`, 'good');
    }
  }
};
