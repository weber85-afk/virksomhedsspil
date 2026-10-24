// Figurer der går rundt: kunder fra gaden og dine hjælpere.
// Begge slags går efter en liste af punkter fra V.findPath.

(function () {
  const L = V.layout;
  const agents = [];

  const SHIRTS = [0xd9534f, 0x5bc0de, 0x8e6bbf, 0x6fbf73, 0xf0ad4e, 0xe84393, 0x00a8a8, 0x7f8c8d];
  const HAIR = [0x2b1d0e, 0x5a3a1e, 0xd9b04c, 0x8b2e16, 0x1a1a1a, 0xcccccc];
  const SKIN = [0xf2c49b, 0xe0ac7e, 0xc68642, 0x8d5524, 0xffdbac];

  function makeAgent(look, speed, x, z) {
    const person = V.person(look);
    V.scene.add(person.group);
    const label = V.label(1.2, 1);
    label.sprite.position.set(0, 2.35, 0);
    person.group.add(label.sprite);
    const a = {
      person, label, speed,
      pos: { x, z },
      yaw: 0,
      path: [],
      onArrive: null,
      wait: 0,
      onWaited: null,
      phase: Math.random() * 6,
      carryShown: '',
      working: false,
    };
    person.group.position.set(x, 0, z);
    agents.push(a);
    return a;
  }

  function removeAgent(a) {
    V.scene.remove(a.person.group);
    agents.splice(agents.indexOf(a), 1);
  }

  function walkTo(a, target, onArrive) {
    a.path = V.findPath(a.pos, target);
    a.onArrive = onArrive;
    a.working = false;
  }
  function after(a, seconds, fn) {
    a.wait = seconds;
    a.onWaited = fn;
  }
  function faceTo(a, x, z) {
    a.yaw = Math.atan2(x - a.pos.x, z - a.pos.z);
  }

  // Vis hvad figuren bærer foran sig
  function showCarry(a, good, n) {
    const key = good ? `${good}:${Math.min(n, 4)}` : '';
    if (key === a.carryShown) return;
    a.carryShown = key;
    a.person.hands.clear();
    if (!good) return;
    for (let i = 0; i < Math.min(n, 4); i++) {
      const m = V.goodModel(good);
      m.scale.setScalar(0.7);
      m.position.y = i * V.goodSize(good).h * 0.7;
      a.person.hands.add(m);
    }
  }

  function stepAgent(a, dt) {
    if (a.wait > 0) {
      a.wait -= dt;
      if (a.wait <= 0 && a.onWaited) {
        const fn = a.onWaited;
        a.onWaited = null;
        fn();
      }
    }
    let moving = false;
    if (a.wait <= 0 && a.path.length) {
      const p = a.path[0];
      const dx = p.x - a.pos.x;
      const dz = p.z - a.pos.z;
      const d = Math.hypot(dx, dz);
      const step = a.speed * dt;
      if (d <= step) {
        a.pos.x = p.x;
        a.pos.z = p.z;
        a.path.shift();
      } else {
        a.pos.x += (dx / d) * step;
        a.pos.z += (dz / d) * step;
        a.yaw = Math.atan2(dx, dz);
      }
      moving = true;
      if (!a.path.length && a.onArrive) {
        const fn = a.onArrive;
        a.onArrive = null;
        fn();
      }
    }
    // Animation: gå, eller arbejd med armene
    a.phase += dt * (moving ? a.speed * 3 : 6);
    const swing = moving ? Math.sin(a.phase) * 0.6 : 0;
    const p = a.person;
    p.legL.rotation.x = swing;
    p.legR.rotation.x = -swing;
    const carrying = p.hands.children.length > 0;
    if (carrying) {
      p.armL.rotation.x = p.armR.rotation.x = -1.1;
    } else if (a.working) {
      p.armL.rotation.x = -0.8 + Math.sin(a.phase * 1.5) * 0.5;
      p.armR.rotation.x = -0.8 - Math.sin(a.phase * 1.5) * 0.5;
    } else {
      p.armL.rotation.x = -swing;
      p.armR.rotation.x = swing;
    }
    p.group.position.set(a.pos.x, 0, a.pos.z);
    p.group.rotation.y = a.yaw;
  }

  // --- Kunder ---
  const customers = [];

  function spawnCustomer(good, qty) {
    if (customers.length >= CONFIG.customers.maxInShop) return;
    const from = G.pick(L.street.ends);
    const look = { shirt: G.pick(SHIRTS), pants: G.pick([0x34508f, 0x333333, 0x6b4423, 0x556b2f]), hair: G.pick(HAIR), skin: G.pick(SKIN), height: G.rand(0.8, 1.05) };
    const a = makeAgent(look, CONFIG.customers.walkSpeed * G.rand(0.85, 1.15), from, L.street.z + G.rand(-1, 1));
    a.good = good;
    a.qty = qty;
    a.exit = -from;
    customers.push(a);
    a.label.set([`💭 ${CONFIG.goods[good].emoji}`]);
    walkTo(a, L.outside, () => walkTo(a, L.inside, () => findShelf(a)));
  }

  function sad(a) {
    a.label.set(['😞']);
    G.customerSad(a.good);
    after(a, 1.2, () => leave(a));
  }

  function findShelf(a) {
    const i = G.shelfWith(a.good);
    if (i < 0) {
      walkTo(a, { x: G.rand(-3, 1), z: 8 }, () => sad(a));
      return;
    }
    const front = V.frontOf.shelf(i);
    walkTo(a, { x: front.x + G.rand(0, 0.4), z: front.z + G.rand(-0.6, 0.6) }, () => {
      faceTo(a, L.shelves[i].x, L.shelves[i].z);
      after(a, 0.8, () => {
        const sh = G.state.shelves[i];
        if (sh.good !== a.good || sh.n <= 0) return G.shelfWith(a.good) >= 0 ? findShelf(a) : sad(a);
        a.got = G.takeFromShelf(i, a.qty);
        showCarry(a, a.good, a.got);
        V.sound?.('pick', 0.3);
        walkTo(a, { x: L.payPoint.x, z: L.payPoint.z + G.rand(-1, 1) }, () => pay(a));
      });
    });
  }

  function pay(a) {
    faceTo(a, L.counter.x, a.pos.z);
    after(a, 0.7, () => {
      const income = G.customerPays(a.good, a.got);
      G.ui?.floatMoney(income, a.pos);
      V.sound?.('coin');
      a.label.set(['😊']);
      leave(a);
    });
  }

  function leave(a) {
    walkTo(a, L.inside, () => walkTo(a, L.outside, () => walkTo(a, { x: a.exit, z: L.street.z + G.rand(-1, 1) }, () => {
      customers.splice(customers.indexOf(a), 1);
      removeAgent(a);
    })));
  }

  // --- Hjælpere ---
  const helpers = new Map();   // medarbejder-id -> figur

  function helperCarry(w) {
    return CONFIG.staff.carry + (G.has('trolley') ? 4 : 0);
  }
  function helperSpeed(w) {
    let s = CONFIG.staff.walkSpeed * (1 + (w.level - 1) * 0.04);
    if (w.skill === 'fast') s *= 1.35;
    return s;
  }
  function hash(str) {
    let h = 0;
    for (const ch of str) h = (h * 31 + ch.charCodeAt(0)) | 0;
    return Math.abs(h);
  }

  function ensureHelpers() {
    const s = G.state;
    for (const w of s.workers) {
      if (helpers.has(w.id)) continue;
      const h = hash(w.id);
      const b = L.breakRoom;
      const a = makeAgent({ shirt: 0xf28c28, pants: 0x34508f, hair: HAIR[h % HAIR.length], skin: SKIN[h % SKIN.length], hat: 0xf2c22b }, helperSpeed(w), b.x - 1, b.z);
      a.workerId = w.id;
      a.think = 0;
      helpers.set(w.id, a);
    }
    for (const [id, a] of helpers) {
      if (!s.workers.some((w) => w.id === id)) {
        removeAgent(a);
        helpers.delete(id);
      }
    }
  }

  const near = (a, p, r = 0.6) => Math.hypot(a.pos.x - p.x, a.pos.z - p.z) < r;

  // Gå hen til et sted og bliv stående der (fx ved maskinen eller i pausen)
  function stayAt(a, p, faceX, faceZ, working) {
    if (near(a, p)) {
      if (faceX !== undefined) faceTo(a, faceX, faceZ);
      a.working = working;
      return;
    }
    walkTo(a, p, () => { if (faceX !== undefined) faceTo(a, faceX, faceZ); });
  }

  function deposit(a, w) {
    walkTo(a, V.frontOf.pallet(w.carry.good), () => {
      const s = G.state;
      if (!w.carry) return;
      const n = Math.min(w.carry.n, G.storageFree());
      s.stock[w.carry.good] += n;
      w.carry.n -= n;
      if (w.carry.n <= 0) w.carry = null;
      else {
        a.label.set([`📦 Lageret er fuldt!`]);
        after(a, 2, () => {});
      }
    });
  }

  function fetch(a, w, good, amount) {
    walkTo(a, V.frontOf.pallet(good), () => {
      const s = G.state;
      const n = Math.min(amount, s.stock[good]);
      if (n <= 0 || w.carry) return;
      s.stock[good] -= n;
      w.carry = { good, n };
    });
  }

  function machineJob(a, w, m) {
    const cfg = CONFIG.machines[m.type];
    const slot = L.slots[m.slot];
    const front = V.frontOf.slot(m.slot);
    if (w.carry) {
      if (G.machineRoom(m, w.carry.good) > 0) {
        walkTo(a, front, () => {
          if (!w.carry) return;
          const n = G.loadMachine(m, w.carry.good, w.carry.n);
          w.carry.n -= n;
          if (w.carry.n <= 0) w.carry = null;
        });
      } else deposit(a, w);
      return;
    }
    const s = G.state;
    const out = G.machineOutput(m);
    // Er der rigeligt af det maskinen laver på lageret, holder hjælperen en pause
    const enough = Object.keys(cfg.output).every((g) => s.stock[g] >= CONFIG.staff.enoughInStock);
    const needs = Object.keys(cfg.input)
      .filter((g) => !enough && (m.inBuf[g] || 0) < CONFIG.machineInputMax * 0.5 && s.stock[g] > 0)
      .sort((x, y) => (m.inBuf[x] || 0) - (m.inBuf[y] || 0));
    const takeOut = () => walkTo(a, front, () => {
      const o = G.machineOutput(m);
      if (!o || w.carry) return;
      const n = G.takeFromMachine(m, o.good, Math.min(o.n, helperCarry(w)));
      w.carry = { good: o.good, n };
    });
    if (out && (out.n >= Math.min(helperCarry(w), CONFIG.machineOutputMax / 2) || !needs.length || m.status.startsWith('📦'))) return takeOut();
    if (needs.length) {
      const g = needs[0];
      return fetch(a, w, g, Math.min(helperCarry(w), G.machineRoom(m, g)));
    }
    stayAt(a, front, slot.x, slot.z, m.busy);
  }

  function shopJob(a, w) {
    const s = G.state;
    const cap = G.shelfCap();
    if (w.carry) {
      const g = w.carry.good;
      let i = s.shelves.findIndex((sh, k) => sh.good === g && G.shelfRoom(k, g) > 0);
      if (i < 0) i = s.shelves.findIndex((sh, k) => G.shelfRoom(k, g) > 0);
      if (i < 0) return deposit(a, w);
      walkTo(a, V.frontOf.shelf(i), () => {
        if (!w.carry) return;
        faceTo(a, L.shelves[i].x, L.shelves[i].z);
        const n = G.putOnShelf(i, w.carry.good, w.carry.n);
        w.carry.n -= n;
        if (w.carry.n <= 0) w.carry = null;
      });
      return;
    }
    // Varer på lageret, som slet ikke står på hylderne
    const missing = G.products().filter((id) => s.stock[id] > 0 && G.onShelves(id) === 0);
    const shelvesWith = (g) => s.shelves.filter((sh) => sh.good === g && sh.n > 0).length;
    // Fyld en hylde op, der er ved at være tom. Står varen også på en anden hylde, og mangler
    // en anden vare plads, får hylden lov at blive tom, så den nye vare kan komme op.
    const low = s.shelves.find((sh) => sh.good && sh.n < cap * 0.6 && s.stock[sh.good] > 0
      && (shelvesWith(sh.good) === 1 || !missing.length));
    if (low) return fetch(a, w, low.good, Math.min(helperCarry(w), cap - low.n));
    // Stil en vare på en tom hylde: helst en der mangler, ellers mere af den der er flest af
    if (s.shelves.some((sh) => !sh.n)) {
      const p = missing.sort((x, y) => CONFIG.goods[y].basePrice - CONFIG.goods[x].basePrice)[0]
        ?? G.products().filter((id) => s.stock[id] >= 5).sort((x, y) => s.stock[y] - s.stock[x])[0];
      if (p) return fetch(a, w, p, Math.min(helperCarry(w), cap));
    }
    stayAt(a, L.cashier, L.counter.x, L.counter.z, false);
  }

  function decide(a, w) {
    const place = w.place;
    const m = G.state.machines.find((x) => x.id === place);
    a.label.set([`${w.face} ${w.name}`]);
    if (m) return machineJob(a, w, m);
    if (place === 'shop') return shopJob(a, w);
    if (w.carry) return deposit(a, w);
    if (place === 'lab') return stayAt(a, { x: L.lab.x - 1.2, z: L.lab.z }, L.lab.x, L.lab.z, true);
    const b = L.breakRoom;
    stayAt(a, { x: b.x + (hash(w.id) % 3) - 0.5, z: b.z - 0.6 }, b.x + 2, b.z - 2, false);
  }

  function tickHelpers(dt) {
    ensureHelpers();
    for (const w of G.state.workers) {
      const a = helpers.get(w.id);
      a.speed = helperSpeed(w);
      showCarry(a, w.carry?.good, w.carry?.n ?? 0);
      if (a.path.length || a.wait > 0) continue;
      a.think -= dt;
      if (a.think > 0) continue;
      a.think = 0.5;
      decide(a, w);
    }
  }

  G.people = {
    spawnCustomer,
    get customers() { return customers.length; },
    agents,   // Til test i konsollen
    tick(dt) {
      tickHelpers(dt);
      for (const a of [...agents]) stepAgent(a, dt);
    },
  };
})();
