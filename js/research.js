// Forskning: lås nye maskiner, varer og smarte ting op. Én forskning ad gangen.

G.researchStatus = function (id) {
  const r = G.state.research;
  if (r.done.includes(id)) return 'done';
  if (r.current?.id === id) return 'active';
  const needs = CONFIG.research[id].needs;
  return needs.every((n) => r.done.includes(n)) ? 'ready' : 'locked';
};

G.researchSpeed = function () {
  let speed = 1;
  for (const w of G.state.workers) {
    if (w.place === 'lab') speed += w.skill === 'researcher' ? CONFIG.researchSpeedPerResearcher + w.level * 0.1 : 0.15;
  }
  return speed;
};

G.startResearch = function (id) {
  const r = G.state.research;
  if (r.current) {
    G.message('🔬 Der er allerede en forskning i gang', 'bad');
    return;
  }
  if (G.researchStatus(id) !== 'ready') return;
  const cfg = CONFIG.research[id];
  if (!G.pay(cfg.cost, 'forskning')) return;
  r.current = { id, progress: 0 };
  G.message(`🔬 Forskningen i ${cfg.name.toLowerCase()} er gået i gang`);
};

G.tickResearch = function (dt) {
  const r = G.state.research;
  if (!r.current) return;
  const cfg = CONFIG.research[r.current.id];
  r.current.progress += (dt / CONFIG.dayLength) * G.researchSpeed();
  if (r.current.progress >= cfg.days) {
    r.done.push(r.current.id);
    G.message(`💡 Forskning færdig: ${cfg.emoji} ${cfg.name}! ${cfg.text}`, 'good');
    G.emit('researchDone', { id: r.current.id });
    r.current = null;
  }
};
