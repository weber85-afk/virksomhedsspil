// Alt man kan gå hen til og bruge med E: paller på lageret, hylder, maskiner, computeren og opslagstavlen.
// Hver ting har prompt() (teksten man ser), use() (E) og evt. alt() (R).

(function () {
  const L = V.layout;
  V.interactables = [];   // { hit (3D-figur man kigger på), prompt(), use(), alt() }

  function addInteractable(hit, handlers) {
    const it = { hit, ...handlers };
    hit.userData.interact = it;
    V.interactables.push(it);
    return it;
  }
  function removeInteractable(it) {
    const i = V.interactables.indexOf(it);
    if (i >= 0) V.interactables.splice(i, 1);
  }
  // En usynlig kasse man kan kigge på
  function hitBox(w, h, d, x, y, z) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial());
    m.position.set(x, y, z);
    m.visible = false;
    V.scene.add(m);
    return m;
  }
  const good = (id) => CONFIG.goods[id];
  const short = (id, n) => `${n} ${good(id).emoji} ${good(id).name.toLowerCase()}`;

  // --- Paller på lageret ---
  const pallets = {};
  function buildPallets() {
    for (const id of L.palletOrder) {
      const p = L.pallets[id];
      const group = V.group(
        V.box(1.2, 0.08, 1.4, 0xb08850, 0, 0.17, 0, 'planks'),
        V.box(1.2, 0.1, 0.12, 0x8b6a3b, 0, 0.06, -0.6), V.box(1.2, 0.1, 0.12, 0x8b6a3b, 0, 0.06, 0), V.box(1.2, 0.1, 0.12, 0x8b6a3b, 0, 0.06, 0.6),
      );
      group.position.set(p.x, 0, p.z);
      const pile = V.pile(1.35, 1.1, 40);
      pile.group.position.y = 0.21;
      pile.group.rotation.y = Math.PI / 2;
      group.add(pile.group);
      const label = V.label(1.5, 1);
      label.sprite.position.set(0.3, 2.1, 0);
      group.add(label.sprite);
      V.scene.add(group);
      const hit = hitBox(1.4, 1.6, 1.5, p.x, 0.8, p.z);
      V.addCollider(p.x, p.z, 1.2, 1.4);
      pallets[id] = { group, pile, label, hit, shown: null };
      addInteractable(hit, {
        visible: () => group.visible,
        prompt() {
          const s = G.state;
          const lines = { title: `${good(id).emoji} ${good(id).name} på lageret: ${s.stock[id]}` };
          if (s.carry) {
            lines.e = G.storageFree() > 0 ? `Læg ${short(s.carry.good, s.carry.n)} på lageret` : '📦 Lageret er fuldt!';
          } else if (s.stock[id] > 0) {
            lines.e = `Tag ${Math.min(s.stock[id], G.carryMax())} ${good(id).emoji}`;
          }
          if (good(id).raw) lines.r = `Køb ${CONFIG.rawQuickBuy} ${good(id).emoji} (${G.fmt(Math.ceil(G.rawPrice(id) * CONFIG.rawQuickBuy))})`;
          return lines;
        },
        use() {
          const s = G.state;
          if (s.carry) {
            const g = s.carry.good;
            const n = G.putDown(Math.min(s.carry.n, G.storageFree()));
            if (n <= 0) return G.message('📦 Lageret er fuldt! Byg en større lagerhal', 'bad');
            s.stock[g] += n;
            V.sound?.('drop');
          } else if (s.stock[id] > 0) {
            const n = G.pickUp(id, s.stock[id]);
            s.stock[id] -= n;
            V.sound?.('pick');
          }
        },
        alt() {
          if (!good(id).raw) return;
          const before = G.state.stock[id];
          G.buyRaw(id, CONFIG.rawQuickBuy, true);
          if (G.state.stock[id] > before) V.sound?.('coin');
          else G.message(G.storageFree() <= 0 ? '📦 Lageret er fuldt!' : '💸 Du har ikke penge nok', 'bad');
        },
      });
    }
  }
  function updatePallets() {
    const s = G.state;
    for (const id of L.palletOrder) {
      const p = pallets[id];
      const show = s.known.includes(id) || s.stock[id] > 0 || (id === 'ore' && G.has('metal'));
      p.group.visible = show;
      p.hit.visible = false;
      p.pile.show(id, s.stock[id]);
      p.label.set([`${good(id).emoji} ${good(id).name}: ${s.stock[id]}`]);
    }
  }

  // --- Hylder i butikken ---
  const shelves = [];
  function buildShelves() {
    L.shelves.forEach((sh, i) => {
      const group = V.group(V.box(0.1, 2, 2.2, 0x8b5a2b, -0.25, 1, 0, 'planks'));
      for (const y of [0.15, 0.85, 1.55]) group.add(V.box(0.6, 0.06, 2.2, 0xd9b37a, 0, y, 0, 'planks'));
      for (const z of [-1.08, 1.08]) group.add(V.box(0.6, 2, 0.06, 0x8b5a2b, 0, 1, z));
      const piles = [0.18, 0.88, 1.58].map((y) => {
        const pile = V.pile(2, 0.5, 7, 2);
        pile.group.position.set(0.02, y, 0);
        pile.group.rotation.y = Math.PI / 2;
        group.add(pile.group);
        return pile;
      });
      const label = V.label(1.4, 1);
      label.sprite.position.set(0.2, 2.45, 0);
      group.add(label.sprite);
      group.position.set(sh.x, 0, sh.z);
      V.scene.add(group);
      V.addCollider(sh.x - 0.05, sh.z, 0.7, 2.3);
      const hit = hitBox(0.9, 2.1, 2.3, sh.x, 1.05, sh.z);
      shelves.push({ group, piles, label });
      addInteractable(hit, {
        prompt() {
          const s = G.state;
          const shelf = s.shelves[i];
          const lines = { title: shelf.n ? `Hylde ${i + 1}: ${short(shelf.good, shelf.n)} (plads til ${G.shelfCap()})` : `Hylde ${i + 1}: tom` };
          if (s.carry) {
            if (good(s.carry.good).demand <= 0) lines.text = `Kunderne køber ikke ${good(s.carry.good).name.toLowerCase()}`;
            else if (shelf.n && shelf.good !== s.carry.good) lines.text = `Der står ${good(shelf.good).name.toLowerCase()} på hylden`;
            else if (G.shelfRoom(i, s.carry.good) <= 0) lines.text = 'Hylden er fuld';
            else lines.e = `Stil ${Math.min(s.carry.n, G.shelfRoom(i, s.carry.good))} ${good(s.carry.good).emoji} på hylden`;
          }
          if (shelf.n && G.carryRoom(shelf.good) > 0) lines.r = `Tag ${good(shelf.good).emoji} ned`;
          return lines;
        },
        use() {
          const c = G.state.carry;
          if (!c) return;
          const n = G.putOnShelf(i, c.good, c.n);
          if (n > 0) {
            G.putDown(n);
            V.sound?.('drop');
          }
        },
        alt() {
          const shelf = G.state.shelves[i];
          if (!shelf.n) return;
          const g = shelf.good;
          const n = G.pickUp(g, shelf.n);
          G.takeFromShelf(i, n);
          if (n) V.sound?.('pick');
        },
      });
    });
  }
  function updateShelves() {
    const s = G.state;
    const per = Math.ceil(G.shelfCap() / 3);
    shelves.forEach((v, i) => {
      const sh = s.shelves[i];
      v.piles.forEach((pile, k) => pile.show(sh.good, sh.good ? Math.max(0, Math.min(per, sh.n - k * per)) : 0));
      v.label.set([sh.n ? `${good(sh.good).emoji} ${sh.n}/${G.shelfCap()}` : '🫙 Tom hylde'], null, sh.n ? 'rgba(40,30,20,0.82)' : 'rgba(170,50,40,0.85)');
    });
  }

  // --- Maskiner ---
  // Hver maskine bygges med forsiden mod +Z og bredden langs X. anim(t, kører) bevæger noget.
  const MACHINE_MODELS = {
    bench() {
      const knife = V.group(V.box(0.5, 0.04, 0.08, 0xdddddd, 0.15, 0, 0), V.box(0.2, 0.06, 0.08, 0x5a3a1e, -0.18, 0, 0));
      knife.position.set(0, 1.0, 0.1);
      return {
        parts: [V.box(2.4, 0.12, 1.3, 0xb07a45, 0, 0.9, 0, 'planks'), ...[[-1.1, -0.55], [1.1, -0.55], [-1.1, 0.55], [1.1, 0.55]].map(([x, z]) => V.box(0.12, 0.85, 0.12, 0x6b4423, x, 0.42, z)), knife],
        anim: (t, on) => { knife.position.x = on ? Math.sin(t * 9) * 0.25 : 0; },
      };
    },
    saw() {
      const blade = V.box(0.8, 0.8, 0.03, 0xc8ccd2, 0, 1.15, 0);
      return {
        parts: [V.box(2.4, 0.9, 1.3, 0x7d8a96, 0, 0.45, 0, 'grain'), V.box(2.4, 0.06, 1.3, 0x9aa6b2, 0, 0.92, 0), blade, V.box(0.4, 0.4, 0.4, 0xe8692b, 0.8, 1.15, -0.35)],
        anim: (t, on, dt) => { if (on) blade.rotation.z -= dt * 14; },
      };
    },
    carpenter() {
      const hammer = V.pivot(0.3, 1.5, 0, V.box(0.06, 0.5, 0.06, 0x6b4423, 0, -0.25, 0), V.box(0.25, 0.12, 0.12, 0x555555, 0, -0.5, 0));
      return {
        parts: [V.box(2.4, 0.12, 1.3, 0xc89a62, 0, 0.9, 0, 'planks'), V.box(2.2, 0.8, 1.1, 0x8b5a2b, 0, 0.42, 0, 'planks'), V.box(0.12, 1.2, 0.12, 0x555555, 0.3, 1.5, -0.4), hammer],
        anim: (t, on) => { hammer.rotation.z = on ? Math.abs(Math.sin(t * 8)) * 0.9 : 0.4; },
      };
    },
    furnace() {
      const fire = V.glowBox(0.7, 0.5, 0.05, 0xff7a1a, 0, 0.75, 0.68);
      return {
        parts: [V.box(1.6, 1.6, 1.3, 0x8a8178, 0, 0.8, 0, 'stone'), fire, V.box(0.5, 1.6, 0.5, 0x6f675f, 0.3, 2.3, -0.3, 'stone'), V.box(2.4, 0.1, 1.3, 0x555555, 0, 0.05, 0)],
        anim: (t, on) => { fire.material.color.setHex(on ? (Math.sin(t * 13) > 0 ? 0xffa030 : 0xff6010) : 0x552200); },
      };
    },
    lathe() {
      const spin = V.box(1.0, 0.25, 0.25, 0xc0c0c0, 0, 1.15, 0.1);
      return {
        parts: [V.box(2.4, 0.9, 1.2, 0x3f7d5a, 0, 0.45, 0), V.box(0.4, 0.6, 0.6, 0x2e5e43, -0.9, 1.2, 0.1), V.box(0.3, 0.4, 0.5, 0x2e5e43, 0.85, 1.1, 0.1), spin],
        anim: (t, on, dt) => { if (on) spin.rotation.x += dt * 20; },
      };
    },
    skateShop() {
      const board = V.group(V.box(0.9, 0.05, 0.28, 0xe0533d), V.box(0.08, 0.08, 0.06, 0xf2e6c8, -0.3, -0.06, -0.1), V.box(0.08, 0.08, 0.06, 0xf2e6c8, 0.3, -0.06, 0.1));
      board.position.set(0, 1.1, 0);
      return {
        parts: [V.box(2.4, 0.12, 1.3, 0x6c5ce7, 0, 0.9, 0), V.box(2.2, 0.8, 1.1, 0x4834d4, 0, 0.42, 0), board, V.box(0.15, 0.3, 0.15, 0x00b894, 0.8, 1.1, -0.3)],
        anim: (t, on) => { board.rotation.y = on ? Math.sin(t * 3) * 0.6 : 0; },
      };
    },
    bikeShop() {
      const arm = V.pivot(0.6, 1.0, -0.2, V.box(0.15, 0.9, 0.15, 0xf2c22b, 0, 0.45, 0), V.box(0.5, 0.12, 0.12, 0xf2c22b, -0.2, 0.9, 0));
      return {
        parts: [V.box(2.4, 0.9, 1.3, 0x2f6fd8, 0, 0.45, 0), V.box(2.4, 0.06, 1.3, 0x5a8ee8, 0, 0.92, 0), arm],
        anim: (t, on) => { arm.rotation.y = on ? Math.sin(t * 2.5) * 1.2 : 0; },
      };
    },
  };

  const slotViews = [];   // Pr. plads: hvad der står der lige nu
  let layoutKey = '';

  function clearSlot(i) {
    const v = slotViews[i];
    if (!v) return;
    V.scene.remove(v.group);
    if (v.hit) V.scene.remove(v.hit);
    if (v.collider) V.removeCollider(v.collider);
    if (v.interact) removeInteractable(v.interact);
    slotViews[i] = null;
  }

  function buildMachine(i, m) {
    const slot = L.slots[i];
    const cfg = CONFIG.machines[m.type];
    const model = MACHINE_MODELS[m.type]();
    const body = V.group(...model.parts);
    // Bakker: råvarer til venstre, færdige ting til højre
    const inputs = Object.keys(cfg.input);
    const inPiles = inputs.map((g, k) => {
      const pile = V.pile(0.5, 0.45, 8, 2);
      pile.group.position.set(-0.85, 1.0, inputs.length > 1 ? (k ? 0.3 : -0.3) : 0.25);
      body.add(pile.group);
      return { good: g, pile };
    });
    const outPile = V.pile(0.55, 0.55, 8, 2);
    outPile.group.position.set(0.85, 1.0, 0.25);
    body.add(V.box(0.7, 0.04, 0.7, 0x2e8b3d, 0.85, 0.97, 0.25), V.box(0.7, 0.04, 0.7, 0xb8860b, -0.85, 0.97, 0.25), outPile.group);
    const label = V.label(2.2, 3);
    label.sprite.position.set(0, 2.9, 0);
    body.add(label.sprite);
    body.position.set(slot.x, 0, slot.z);
    body.rotation.y = slot.face * Math.PI / 2;
    V.scene.add(body);
    const hit = hitBox(1.8, 2.2, 2.6, slot.x, 1.1, slot.z);
    const collider = V.addCollider(slot.x, slot.z, 1.5, 2.5);
    const view = { group: body, hit, collider, model, inPiles, outPile, label, machineId: m.id };
    view.interact = addInteractable(hit, {
      prompt() {
        const mm = G.state.machines.find((x) => x.id === m.id);
        if (!mm) return null;
        const s = G.state;
        const lines = { title: `${cfg.emoji} ${cfg.name} · ${mm.status}` };
        const out = G.machineOutput(mm);
        if (s.carry && G.machineRoom(mm, s.carry.good) > 0) {
          lines.e = `Læg ${Math.min(s.carry.n, G.machineRoom(mm, s.carry.good))} ${good(s.carry.good).emoji} i`;
        } else if (out && G.carryRoom(out.good) > 0) {
          lines.e = `Tag ${Math.min(out.n, G.carryRoom(out.good))} ${good(out.good).emoji} ud`;
        } else if (s.carry && !cfg.input[s.carry.good]) {
          lines.text = `${cfg.name} bruger ikke ${good(s.carry.good).name.toLowerCase()}`;
        } else if (s.carry) {
          lines.text = 'Maskinen er fyldt op';
        }
        lines.r = 'Mere om maskinen';
        return lines;
      },
      use() {
        const mm = G.state.machines.find((x) => x.id === m.id);
        const s = G.state;
        if (!mm) return;
        if (s.carry && G.machineRoom(mm, s.carry.good) > 0) {
          const n = G.loadMachine(mm, s.carry.good, s.carry.n);
          G.putDown(n);
          V.sound?.('drop');
          return;
        }
        const out = G.machineOutput(mm);
        if (out && G.carryRoom(out.good) > 0) {
          const n = G.pickUp(out.good, out.n);
          G.takeFromMachine(mm, out.good, n);
          V.sound?.('pick');
        }
      },
      alt() {
        G.ui.openMenu('machine', m.id);
      },
    });
    slotViews[i] = view;
  }

  function buildEmptySlot(i, locked) {
    const slot = L.slots[i];
    const group = V.group();
    const color = locked ? 0x999999 : 0xf2c22b;
    // Streger på gulvet, og et reb om de låste pladser
    for (const [w, d, x, z] of [[2.6, 0.12, 0, -1.3], [2.6, 0.12, 0, 1.3], [0.12, 2.6, -1.3, 0], [0.12, 2.6, 1.3, 0]]) {
      group.add(V.box(w, 0.02, d, color, x, 0.01, z));
    }
    if (locked) {
      for (const [x, z] of [[-1.2, -1.2], [1.2, -1.2], [-1.2, 1.2], [1.2, 1.2]]) group.add(V.box(0.1, 0.9, 0.1, 0xcc3333, x, 0.45, z));
      for (const [w, d, x, z] of [[2.4, 0.04, 0, -1.2], [2.4, 0.04, 0, 1.2], [0.04, 2.4, -1.2, 0], [0.04, 2.4, 1.2, 0]]) group.add(V.box(w, 0.04, d, 0xf2c22b, x, 0.8, z));
    }
    const sign = V.textSign(locked ? ['🔒 Låst plads', 'Udvid på computeren'] : ['➕ Ledig plads', 'Tryk E: køb maskine'], { width: 1.6, height: 0.6, bg: locked ? '#777777' : '#2e8b3d' });
    sign.position.set(0, 1.3, 0);
    sign.rotation.y = slot.face * Math.PI / 2;
    group.add(sign, V.box(0.08, 1, 0.08, 0x5a3a1e, 0, 0.5, 0));
    group.position.set(slot.x, 0, slot.z);
    V.scene.add(group);
    const hit = hitBox(2.6, 1.8, 2.6, slot.x, 0.9, slot.z);
    const view = { group, hit, collider: locked ? V.addCollider(slot.x, slot.z, 2.5, 2.5) : null };
    view.interact = addInteractable(hit, {
      prompt: () => (locked ? { title: '🔒 Låst plads', text: 'Gør værkstedet større på computeren 💻' } : { title: '➕ Ledig plads', e: 'Køb en maskine her' }),
      use() {
        if (!locked) G.ui.openMenu('buyMachine', i);
      },
    });
    slotViews[i] = view;
  }

  function updateMachines(dt, t) {
    const s = G.state;
    const key = `${G.slotsMax()}|${s.machines.map((m) => `${m.id}:${m.slot}`).join(',')}`;
    if (key !== layoutKey) {
      layoutKey = key;
      for (let i = 0; i < G.slotsTotal(); i++) {
        const m = G.machineAt(i);
        const v = slotViews[i];
        const want = m ? `m:${m.id}` : i < G.slotsMax() ? 'free' : 'locked';
        if (v && v.kind === want) continue;
        clearSlot(i);
        if (m) buildMachine(i, m);
        else buildEmptySlot(i, want === 'locked');
        slotViews[i].kind = want;
      }
      V.rebuildNav();
    }
    for (const m of s.machines) {
      const v = slotViews[m.slot];
      if (!v?.model) continue;
      const cfg = CONFIG.machines[m.type];
      v.model.anim(t, m.busy && !m.brokenDays, dt);
      for (const p of v.inPiles) p.pile.show(p.good, m.inBuf[p.good] || 0);
      const out = G.machineOutput(m);
      v.outPile.show(out?.good ?? null, out?.n ?? 0);
      const inText = Object.keys(cfg.input).map((g) => `${m.inBuf[g] || 0}${good(g).emoji}`).join(' ');
      const outText = Object.keys(cfg.output).map((g) => `${m.outBuf[g] || 0}${good(g).emoji}`).join(' ');
      const warn = m.status.startsWith('⚠️') || m.status.startsWith('📦') || m.status.startsWith('🔧');
      v.label.set([`${cfg.emoji} ${cfg.name}${m.level > 1 ? ' ⭐' + m.level : ''}`, m.status, `Inde: ${inText}  ➜  Færdige: ${outText}`],
        m.busy ? m.progress / cfg.time : 0, warn ? 'rgba(170,50,40,0.88)' : 'rgba(40,30,20,0.82)');
    }
  }

  // --- Computer, opslagstavle, laboratorium ---
  function buildFurniture() {
    const c = L.computer;
    const desk = V.group(
      V.box(1.2, 0.08, 2, 0xb07a45, 0, 0.85, 0, 'planks'), V.box(1.1, 0.8, 0.08, 0x8b5a2b, 0, 0.42, -0.9), V.box(1.1, 0.8, 0.08, 0x8b5a2b, 0, 0.42, 0.9),
      V.box(0.12, 0.7, 1.0, 0x222222, 0.3, 1.3, 0), V.glowBox(0.02, 0.6, 0.9, 0x58b4ff, 0.23, 1.3, 0), V.box(0.4, 0.04, 0.8, 0x333333, -0.1, 0.9, 0),
    );
    desk.position.set(c.x, 0, c.z);
    const sign = V.textSign(['💻 COMPUTER', 'Køb, forsk, ansæt'], { width: 1.8, height: 0.6, bg: '#2f6fd8' });
    sign.position.set(c.x + 0.6, 2.4, c.z);
    sign.rotation.y = -Math.PI / 2;
    V.scene.add(desk, sign);
    V.addCollider(c.x, c.z, 1.2, 2);
    addInteractable(hitBox(1.4, 2, 2.2, c.x, 1, c.z), {
      prompt: () => ({ title: '💻 Computeren', e: 'Brug computeren' }),
      use: () => G.ui.openMenu('computer'),
    });

    // Opslagstavle med bestillinger
    const b = L.board;
    const notes = [];
    const board = V.group(V.box(2.4, 1.6, 0.08, 0xa0703a, 0, 0, 0, 'grain'));
    for (let k = 0; k < 6; k++) {
      const note = V.box(0.5, 0.4, 0.02, [0xfff59d, 0xffccbc, 0xc5e1a5][k % 3], -0.75 + (k % 3) * 0.75, 0.35 - Math.floor(k / 3) * 0.6, 0.05);
      notes.push(note);
      board.add(note);
    }
    board.position.set(b.x, 1.8, b.z + 0.2);
    const bsign = V.textSign(['📋 BESTILLINGER'], { width: 2.4, height: 0.4, bg: '#b8860b' });
    bsign.position.set(b.x, 2.9, b.z + 0.22);
    V.scene.add(board, bsign);
    V.boardNotes = notes;
    addInteractable(hitBox(2.6, 2, 0.6, b.x, 1.9, b.z + 0.3), {
      prompt() {
        const s = G.state;
        const n = s.regulars.orders.length + s.contracts.offers.length + s.contracts.active.length;
        return { title: `📋 Opslagstavlen${n ? ` (${n})` : ''}`, e: 'Se bestillinger' };
      },
      use: () => G.ui.openMenu('orders'),
    });

    // Laboratorium
    const l = L.lab;
    const lab = V.group(
      V.box(1.2, 0.08, 2.2, 0xeeeeee, 0, 0.9, 0), V.box(1.1, 0.86, 2.1, 0xcfd8dc, 0, 0.43, 0),
      V.box(0.15, 0.4, 0.15, 0x7ddc6a, 0, 1.15, -0.6), V.box(0.15, 0.3, 0.15, 0x58b4ff, 0, 1.1, -0.2), V.box(0.2, 0.5, 0.2, 0xe57373, 0, 1.2, 0.4),
    );
    lab.position.set(l.x, 0, l.z);
    const lsign = V.textSign(['🔬 LABORATORIUM'], { width: 2.2, height: 0.45, bg: '#00897b' });
    lsign.position.set(l.x + 0.6, 2.4, l.z);
    lsign.rotation.y = -Math.PI / 2;
    V.scene.add(lab, lsign);
    V.addCollider(l.x, l.z, 1.2, 2.2);
    V.labLabel = V.label(1.8, 2);
    V.labLabel.sprite.position.set(l.x, 2.0, l.z);
    V.scene.add(V.labLabel.sprite);
    addInteractable(hitBox(1.4, 2, 2.4, l.x, 1, l.z), {
      prompt: () => ({ title: '🔬 Laboratoriet', e: 'Se forskning' }),
      use: () => G.ui.openMenu('computer', 'research'),
    });
  }

  function updateFurniture() {
    const s = G.state;
    const n = s.regulars.orders.length + s.contracts.offers.length + s.contracts.active.length;
    V.boardNotes.forEach((note, k) => { note.visible = k < n; });
    const cur = s.research.current;
    if (cur) V.labLabel.set([`${CONFIG.research[cur.id].emoji} ${CONFIG.research[cur.id].name}`, 'Forsker…'], cur.progress / CONFIG.research[cur.id].days);
    else V.labLabel.set(['🔬 Ingen forskning', 'Start på computeren']);
  }

  V.buildStations = function () {
    buildPallets();
    buildShelves();
    buildFurniture();
  };

  let time = 0;
  let slow = 0;
  V.updateStations = function (dt) {
    time += dt;
    updateMachines(dt, time);
    slow += dt;
    if (slow > 0.15) {
      slow = 0;
      updatePallets();
      updateShelves();
      updateFurniture();
    }
  };
})();
