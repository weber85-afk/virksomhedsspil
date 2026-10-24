// Verden: værkstedet, lageret, butikken og gaden udenfor.
// Nord er -Z. Butikken ligger mod syd (+Z), og gaden er uden for butiksdøren.

(function () {
  // --- Hvor tingene står ---
  const L = {
    hall: { minX: -12, maxX: 12, minZ: -31, maxZ: 12 },
    wallHeight: 4.5,
    shopZ: 4,                      // Væggen mellem værksted og butik
    door: { x: 0, half: 1.5 },     // Butiksdøren i sydvæggen
    // Pladserne til maskiner (to rækker langs midtergangen)
    slots: [],
    // Pallerne på lageret langs vestvæggen, én pr. vare
    palletOrder: ['wood', 'ore', 'planks', 'iron', 'wheel', 'sword', 'birdhouse', 'skateboard', 'bike'],
    pallets: {},
    shelves: [
      { x: -11.3, z: 6.2, face: 1 }, { x: -11.3, z: 9.8, face: 1 },
      { x: -6, z: 6.2, face: 1 }, { x: -6, z: 9.8, face: 1 },
    ],
    counter: { x: 6.5, z: 8 },
    payPoint: { x: 4.9, z: 8 },     // Her står kunden og betaler
    cashier: { x: 8, z: 8 },        // Her står hjælperen i butikken
    board: { x: 8, z: 4 },          // Opslagstavlen (på butikssiden af væggen)
    computer: { x: 11.2, z: 1.5 },
    lab: { x: 11.2, z: -4.5 },
    breakRoom: { x: 10, z: -10.5 },
    start: { x: 0, z: 7.5, yaw: 0 },
    inside: { x: 0, z: 10.6 },
    outside: { x: 0, z: 13.6 },
    street: { z: 16.5, ends: [-20, 20] },
  };
  const rows = [-1, -6.5, -12, -17.5, -23, -28.5];
  for (const z of rows) for (const side of [-1, 1]) L.slots.push({ x: side * 4.6, z, face: -side });
  L.palletOrder.forEach((id, i) => { L.pallets[id] = { x: -10.7, z: 2.4 - i * 1.6 }; });
  V.layout = L;

  // Hvor man skal stå for at bruge en ting (lidt foran den)
  V.frontOf = {
    pallet: (id) => ({ x: L.pallets[id].x + 1.35, z: L.pallets[id].z }),
    shelf: (i) => ({ x: L.shelves[i].x + 1.15, z: L.shelves[i].z }),
    slot: (i) => ({ x: L.slots[i].x + L.slots[i].face * 1.7, z: L.slots[i].z }),
  };

  // --- Renderer, scene og kamera ---
  V.init = function (canvas) {
    // ?test i adressen: billedet gemmes, så skærmbilleder altid viser det nyeste
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: location.search.includes('test') });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    renderer.outputEncoding = THREE.sRGBEncoding;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xa8d8f0);
    scene.fog = new THREE.Fog(0xa8d8f0, 45, 95);
    const camera = new THREE.PerspectiveCamera(70, 1, 0.05, 200);
    scene.add(camera);
    V.renderer = renderer;
    V.scene = scene;
    V.camera = camera;

    scene.add(new THREE.HemisphereLight(0xfff6e5, 0x8a7560, 0.6));
    scene.add(new THREE.AmbientLight(0xffffff, 0.15));
    const sun = new THREE.DirectionalLight(0xfff2d8, 0.4);
    sun.position.set(20, 40, 15);
    scene.add(sun);

    function resize() {
      renderer.setSize(innerWidth, innerHeight, false);
      camera.aspect = innerWidth / innerHeight;
      camera.updateProjectionMatrix();
    }
    addEventListener('resize', resize);
    resize();

    buildBuilding();
    buildOutside();
  };

  V.colliders = [];   // Firkanter man ikke kan gå igennem: { minX, maxX, minZ, maxZ }
  V.addCollider = function (x, z, w, d) {
    const c = { minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 };
    V.colliders.push(c);
    return c;
  };
  V.removeCollider = function (c) {
    const i = V.colliders.indexOf(c);
    if (i >= 0) V.colliders.splice(i, 1);
  };

  // Skub en figur ud af ting den går ind i
  V.pushOut = function (pos, radius) {
    for (const c of V.colliders) {
      const nx = Math.max(c.minX, Math.min(pos.x, c.maxX));
      const nz = Math.max(c.minZ, Math.min(pos.z, c.maxZ));
      const dx = pos.x - nx;
      const dz = pos.z - nz;
      const d2 = dx * dx + dz * dz;
      if (d2 >= radius * radius) continue;
      if (d2 > 1e-6) {
        const d = Math.sqrt(d2);
        pos.x = nx + (dx / d) * radius;
        pos.z = nz + (dz / d) * radius;
      } else {
        // Midt inde i kassen: skub ud ad den nærmeste side
        const opts = [[c.minX - radius - pos.x, 0], [c.maxX + radius - pos.x, 0], [0, c.minZ - radius - pos.z], [0, c.maxZ + radius - pos.z]];
        opts.sort((a, b) => Math.abs(a[0] + a[1]) - Math.abs(b[0] + b[1]));
        pos.x += opts[0][0];
        pos.z += opts[0][1];
      }
    }
    pos.x = Math.max(-40, Math.min(40, pos.x));
    pos.z = Math.max(-34, Math.min(32, pos.z));
  };

  function add(...things) {
    for (const t of things) V.scene.add(t);
  }

  // En væg fra (x1,z1) til (x2,z2) – kun lige vægge
  function wall(x1, z1, x2, z2, color = 0xc49a6c, pattern = 'planks') {
    const h = L.wallHeight;
    const w = Math.abs(x2 - x1) || 0.3;
    const d = Math.abs(z2 - z1) || 0.3;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), V.material(color, pattern, Math.max(1, Math.round((w + d) / 3)), 1.5));
    mesh.position.set((x1 + x2) / 2, h / 2, (z1 + z2) / 2);
    add(mesh);
    V.addCollider(mesh.position.x, mesh.position.z, w, d);
  }

  function buildBuilding() {
    const { minX, maxX, minZ, maxZ } = L.hall;
    const W = maxX - minX;
    // Gulve: beton i værkstedet, fliser i butikken
    const workFloor = new THREE.Mesh(new THREE.BoxGeometry(W, 0.1, L.shopZ - minZ), V.material(0x9c968c, 'grain', 24, 36));
    workFloor.position.set(0, -0.05, (minZ + L.shopZ) / 2);
    const shopFloor = new THREE.Mesh(new THREE.BoxGeometry(W, 0.1, maxZ - L.shopZ), V.material(0xe8d2a8, 'tiles', 12, 4));
    shopFloor.position.set(0, -0.05, (L.shopZ + maxZ) / 2);
    add(workFloor, shopFloor);
    // Gul streg langs midtergangen
    add(V.box(0.12, 0.02, L.shopZ - minZ - 2, 0xf2c22b, -2.6, 0.01, (minZ + L.shopZ) / 2 - 1));
    add(V.box(0.12, 0.02, L.shopZ - minZ - 2, 0xf2c22b, 2.6, 0.01, (minZ + L.shopZ) / 2 - 1));
    // Lagerområdet er markeret med en blå streg
    add(V.box(0.12, 0.02, 14.5, 0x2f6fd8, -9.1, 0.01, -3.6));

    // Ydervægge
    wall(minX, minZ, minX, maxZ);
    wall(maxX, minZ, maxX, maxZ);
    wall(minX, minZ, maxX, minZ);
    // Sydvæggen med dør og vinduer (mursten udenpå)
    wall(minX, maxZ, L.door.x - L.door.half, maxZ, 0xc96f4a, 'bricks');
    wall(L.door.x + L.door.half, maxZ, maxX, maxZ, 0xc96f4a, 'bricks');
    for (const x of [-7, 7]) {
      // Vinduer: lyseblå ruder på begge sider af muren
      for (const side of [-1, 1]) add(V.glowBox(4, 1.8, 0.02, 0xa8d8f0, x, 1.9, maxZ + side * 0.17));
      add(V.box(4.2, 0.15, 0.4, 0xffffff, x, 0.95, maxZ), V.box(4.2, 0.15, 0.4, 0xffffff, x, 2.85, maxZ), V.box(0.12, 1.8, 0.4, 0xffffff, x, 1.9, maxZ));
    }
    // Dørkarm og skilt over døren
    add(V.box(3.2, 0.3, 0.5, 0x6b4423, 0, 3.0, maxZ));
    add(V.box(3.4, 1.4, 0.5, 0xc96f4a, 0, 3.85, maxZ, 'bricks'));
    const sign = V.textSign(['🏭 VÆRKSTEDET', 'Butik & fabrik'], { width: 5, height: 1.1, bg: '#e8692b' });
    sign.position.set(0, 3.9, maxZ + 0.32);
    add(sign);

    // Væggen mellem værksted og butik (med en bred åbning)
    wall(minX, L.shopZ, -3, L.shopZ, 0xd9b98c);
    wall(3, L.shopZ, maxX, L.shopZ, 0xd9b98c);
    add(V.box(6, 0.8, 0.3, 0xd9b98c, 0, L.wallHeight - 0.4, L.shopZ, 'planks'));
    const shopSign = V.textSign(['🛒 BUTIK'], { width: 2.2, height: 0.5, bg: '#2e8b3d' });
    shopSign.position.set(0, 3.5, L.shopZ - 0.2);
    shopSign.rotation.y = Math.PI;
    const workSign = V.textSign(['🔨 VÆRKSTED'], { width: 2.6, height: 0.5, bg: '#2f6fd8' });
    workSign.position.set(0, 3.5, L.shopZ + 0.2);
    add(shopSign, workSign);
    const storeSign = V.textSign(['📦 LAGER'], { width: 2.2, height: 0.5, bg: '#2f6fd8' });
    storeSign.position.set(minX + 0.2, 3.3, -3.6);
    storeSign.rotation.y = Math.PI / 2;
    add(storeSign);

    // Loft med lamper
    const ceiling = new THREE.Mesh(new THREE.BoxGeometry(W, 0.2, maxZ - minZ), V.material(0x8b6a4a, 'planks', 12, 20));
    ceiling.position.set(0, L.wallHeight + 0.1, (minZ + maxZ) / 2);
    add(ceiling);
    for (let z = minZ + 4; z < maxZ; z += 6) for (const x of [-6, 6]) add(V.glowBox(2.4, 0.1, 0.5, 0xfff6d0, x, L.wallHeight - 0.02, z));

    // Disken med kasseapparat
    const c = L.counter;
    add(V.box(1, 1.05, 3.2, 0x8b5a2b, c.x, 0.52, c.z, 'planks'), V.box(1.2, 0.08, 3.4, 0xd9b37a, c.x, 1.08, c.z));
    add(V.box(0.5, 0.3, 0.45, 0x444444, c.x, 1.27, c.z - 0.6), V.box(0.4, 0.12, 0.05, 0x7ddc6a, c.x - 0.2, 1.38, c.z - 0.6));
    V.addCollider(c.x, c.z, 1.2, 3.4);
    const cash = V.textSign(['💰 KASSE'], { width: 1.2, height: 0.35, bg: '#b8860b' });
    cash.position.set(c.x - 0.62, 0.75, c.z);
    cash.rotation.y = -Math.PI / 2;
    add(cash);

    // Pauserum: sofa og kaffemaskine
    const b = L.breakRoom;
    add(V.box(2.6, 0.5, 1, 0x9c3d54, b.x + 0.6, 0.25, b.z - 2), V.box(2.6, 0.8, 0.3, 0x9c3d54, b.x + 0.6, 0.6, b.z - 2.45));
    add(V.box(0.8, 1, 0.6, 0x555555, b.x + 1.4, 0.5, b.z + 1.5), V.glowBox(0.15, 0.15, 0.05, 0xff5533, b.x + 1.4, 0.8, b.z + 1.18));
    V.addCollider(b.x + 0.6, b.z - 2.2, 2.6, 1.2);
    V.addCollider(b.x + 1.4, b.z + 1.5, 0.8, 0.6);
    const breakSign = V.textSign(['☕ PAUSE'], { width: 1.8, height: 0.45, bg: '#9c3d54' });
    breakSign.position.set(L.hall.maxX - 0.2, 2.8, b.z);
    breakSign.rotation.y = -Math.PI / 2;
    add(breakSign);
  }

  function buildOutside() {
    // Græs, vej og fortov
    const grass = new THREE.Mesh(new THREE.BoxGeometry(160, 0.1, 160), V.material(0x6fae4a, 'grass', 60, 60));
    grass.position.set(0, -0.12, 0);
    add(grass);
    add(V.box(160, 0.06, 4.5, 0x555b60, 0, -0.04, 16.5, 'stone'));
    add(V.box(160, 0.1, 2, 0xc9c2b4, 0, -0.03, 13.3, 'tiles'));
    for (let x = -70; x < 70; x += 5) add(V.box(2, 0.02, 0.2, 0xffffff, x, 0.0, 16.5));
    // Huse på den anden side af vejen
    const colors = [0xe8c547, 0xd9534f, 0x5bc0de, 0xf0ad4e, 0x8e6bbf, 0x6fbf73];
    for (let i = 0; i < 8; i++) {
      const x = -32 + i * 9;
      const h = 4 + (i % 3);
      const color = colors[i % colors.length];
      add(V.box(7, h, 6, color, x, h / 2, 25, 'bricks'), V.box(7.4, 0.6, 6.4, 0x7a3b2e, x, h + 0.3, 25));
      add(V.box(1.2, 2, 0.1, 0x6b4423, x, 1, 21.95), V.box(1.4, 1.2, 0.1, 0xbfe6ff, x - 2, 2.2, 21.95), V.box(1.4, 1.2, 0.1, 0xbfe6ff, x + 2, 2.2, 21.95));
    }
    // Træer
    for (const [x, z] of [[-18, 11], [-24, 6], [18, 11], [25, 4], [-20, -10], [20, -16], [-22, -26], [24, -30], [-40, 30], [40, 28]]) {
      add(V.box(0.6, 3, 0.6, 0x6b4423, x, 1.5, z, 'bark'), V.box(3, 2.6, 3, 0x3f8f3a, x, 4, z), V.box(2, 1.2, 2, 0x4fa548, x, 5.8, z));
    }
  }

  // --- Veje for figurerne: et gitter med felter på 0,5 m, hvor de kan gå ---
  const CELL = 0.5;
  const GX0 = -34;
  const GZ0 = -34;
  const GW = 136;
  const GH = 130;
  let blocked = new Uint8Array(GW * GH);
  const cellOf = (x, z) => [Math.floor((x - GX0) / CELL), Math.floor((z - GZ0) / CELL)];
  const inside = (cx, cz) => cx >= 0 && cz >= 0 && cx < GW && cz < GH;

  V.rebuildNav = function () {
    blocked = new Uint8Array(GW * GH);
    const pad = 0.3;
    for (const c of V.colliders) {
      const [x0, z0] = cellOf(c.minX - pad, c.minZ - pad);
      const [x1, z1] = cellOf(c.maxX + pad, c.maxZ + pad);
      for (let x = Math.max(0, x0); x <= Math.min(GW - 1, x1); x++) {
        for (let z = Math.max(0, z0); z <= Math.min(GH - 1, z1); z++) blocked[z * GW + x] = 1;
      }
    }
  };
  const free = (cx, cz) => inside(cx, cz) && !blocked[cz * GW + cx];

  // Find nærmeste felt man kan stå på
  function nearestFree(cx, cz) {
    if (free(cx, cz)) return [cx, cz];
    for (let r = 1; r < 8; r++) {
      for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) === r && free(cx + dx, cz + dz)) return [cx + dx, cz + dz];
      }
    }
    return [cx, cz];
  }

  // Kan man gå lige fra a til b uden at ramme noget?
  function lineFree(ax, az, bx, bz) {
    const steps = Math.ceil(Math.hypot(bx - ax, bz - az) * 2);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      if (!free(Math.floor(ax + (bx - ax) * t), Math.floor(az + (bz - az) * t))) return false;
    }
    return true;
  }

  // A*: giver en liste af punkter { x, z } fra 'from' til 'to'
  V.findPath = function (from, to) {
    let [sx, sz] = nearestFree(...cellOf(from.x, from.z));
    const [tx, tz] = nearestFree(...cellOf(to.x, to.z));
    const start = sz * GW + sx;
    const goal = tz * GW + tx;
    const g = new Float32Array(GW * GH).fill(Infinity);
    const came = new Int32Array(GW * GH).fill(-1);
    const closed = new Uint8Array(GW * GH);
    const heap = [];
    const push = (node, f) => {
      heap.push([f, node]);
      let i = heap.length - 1;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (heap[p][0] <= heap[i][0]) break;
        [heap[p], heap[i]] = [heap[i], heap[p]];
        i = p;
      }
    };
    const pop = () => {
      const top = heap[0];
      const last = heap.pop();
      if (heap.length) {
        heap[0] = last;
        let i = 0;
        for (;;) {
          const l = i * 2 + 1;
          const r = l + 1;
          let m = i;
          if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
          if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
          if (m === i) break;
          [heap[m], heap[i]] = [heap[i], heap[m]];
          i = m;
        }
      }
      return top[1];
    };
    const h = (n) => Math.hypot((n % GW) - tx, Math.floor(n / GW) - tz);
    g[start] = 0;
    push(start, h(start));
    let found = false;
    let guard = 0;
    while (heap.length && guard++ < 40000) {
      const n = pop();
      if (n === goal) { found = true; break; }
      if (closed[n]) continue;
      closed[n] = 1;
      const nx = n % GW;
      const nz = Math.floor(n / GW);
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
        if (!dx && !dz) continue;
        const cx = nx + dx;
        const cz = nz + dz;
        if (!free(cx, cz)) continue;
        if (dx && dz && (!free(nx + dx, nz) || !free(nx, nz + dz))) continue;   // Ikke skråt gennem hjørner
        const m = cz * GW + cx;
        const cost = g[n] + (dx && dz ? 1.414 : 1);
        if (cost < g[m]) {
          g[m] = cost;
          came[m] = n;
          push(m, cost + h(m));
        }
      }
    }
    if (!found) return [{ x: to.x, z: to.z }];
    // Gå baglæns fra målet, og spring punkter over, når man kan gå lige
    const cells = [];
    for (let n = goal; n !== -1; n = came[n]) cells.push(n);
    cells.reverse();
    const pts = [];
    let anchor = cells[0];
    for (let i = 1; i < cells.length; i++) {
      const a = anchor;
      const next = cells[i];
      if (i === cells.length - 1 || !lineFree(a % GW + 0.5, Math.floor(a / GW) + 0.5, cells[i + 1] % GW + 0.5, Math.floor(cells[i + 1] / GW) + 0.5)) {
        pts.push({ x: GX0 + (next % GW + 0.5) * CELL, z: GZ0 + (Math.floor(next / GW) + 0.5) * CELL });
        anchor = next;
      }
    }
    pts.push({ x: to.x, z: to.z });
    return pts;
  };
})();
