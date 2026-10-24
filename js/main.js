// Spil-løkken: tiden går, maskinerne arbejder, kunder og hjælpere går rundt,
// og hver 40. sekund er det en ny dag.

function newDay() {
  const s = G.state;
  s.day++;
  s.dayTime = 0;
  G.marketNewDay();
  G.economyNewDay();
  G.staffNewDay();
  G.customersNewDay();
  G.eventsNewDay();
  saveGame();
}

function saveGame() {
  G.player.remember();
  G.save();
}
G.on('beforeSave', () => G.player.remember());

// Spillets tid går (kun når man spiller, og der ikke er en menu åben)
function tick(dt) {
  const s = G.state;
  s.dayTime += dt;
  G.tickProduction(dt);
  G.tickCustomers(dt);
  G.tickResearch(dt);
  G.people.tick(dt);
  if (s.dayTime >= CONFIG.dayLength) newDay();
}

function start() {
  if (!G.load()) G.state = newState();
  if (!G.state.candidates.length) G.refreshCandidates();
  if (!G.state.market.wood.history.length) G.marketNewDay();

  V.init(document.getElementById('game'));
  V.buildStations();
  V.updateStations(0);
  V.rebuildNav();
  G.player.init();
  G.ui.init();
  G.ui.render(true);

  let last = performance.now();
  let uiTimer = 0;
  let saveTimer = 0;
  let checkTimer = 0;

  // Ét billede: tiden går, man går rundt, og verden tegnes
  function frame(real) {
    const paused = G.ui.paused;
    if (!paused) {
      let time = real;
      while (time > 0) {
        const step = Math.min(0.05, time);
        tick(step);
        time -= step;
      }
    }
    // Man går i små skridt, så man ikke kan smutte gennem en væg på en langsom computer
    const steps = Math.ceil(real / 0.05) || 1;
    for (let i = 0; i < steps; i++) G.player.update(real / steps, !paused);
    V.updateStations(paused ? 0 : real);
    V.renderer.render(V.scene, V.camera);

    checkTimer += real;
    if (checkTimer > 0.5) {
      checkTimer = 0;
      G.checkGoals();
      G.checkLevel();
    }
    uiTimer += real;
    if (uiTimer > 0.2) {
      uiTimer = 0;
      G.ui.render();
    }
    saveTimer += real;
    if (saveTimer > CONFIG.autosaveSeconds) {
      saveTimer = 0;
      saveGame();
    }
  }
  function loop(now) {
    requestAnimationFrame(loop);
    frame(Math.min(0.25, (now - last) / 1000));
    last = now;
  }
  requestAnimationFrame(loop);

  addEventListener('beforeunload', () => {
    if (!G.resetting) saveGame();
  });
  // Til test i browserens konsol
  window.G = G;
  window.V = V;
  window.frame = (dt = 0.05, n = 1) => { for (let i = 0; i < n; i++) frame(dt); };
  window.fastForward = (seconds) => {
    for (let t = 0; t < seconds; t += 0.05) tick(0.05);
    V.updateStations(0.05);
    G.checkGoals();
    G.ui.render(true);
  };
}

start();
