// Små hjælpere til at bygge blokkede figurer af kasser, lidt ligesom i Minecraft (og Andejagt).
// Alt det man ser i 3D, samles i V.
const V = {};

(function () {
  // Farverne i koden er almindelige skærmfarver (sRGB)
  THREE.ColorManagement.legacyMode = false;

  // --- Pixel-mønstre (16 x 16) i gråtoner, så farven på kassen bestemmer farven ---
  const SIZE = 16;
  function seeded(seed) {
    return function () {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const patterns = {
    grain: (px, r) => {
      for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) px(x, y, 225 + Math.floor(r() * 31));
    },
    planks: (px, r) => {
      for (let y = 0; y < SIZE; y++) {
        const offset = Math.floor(y / 4) * 5;
        for (let x = 0; x < SIZE; x++) {
          const seam = y % 4 === 3 || (x + offset) % 16 === 0;
          px(x, y, seam ? 150 : 215 + Math.floor(r() * 30));
        }
      }
    },
    stone: (px, r) => {
      for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
        const crack = (x + Math.floor(y / 5) * 3) % 7 === 0 || y % 5 === 4;
        px(x, y, crack ? 160 : 205 + Math.floor(r() * 45));
      }
    },
    bark: (px, r) => {
      for (let x = 0; x < SIZE; x++) {
        const base = x % 4 === 0 ? 170 : 220 + Math.floor(r() * 30);
        for (let y = 0; y < SIZE; y++) px(x, y, r() < 0.12 ? base - 40 : base);
      }
    },
    tiles: (px, r) => {
      for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
        px(x, y, x % 8 === 0 || y % 8 === 0 ? 175 : 235 + Math.floor(r() * 15));
      }
    },
    bricks: (px, r) => {
      for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
        const row = Math.floor(y / 4);
        const seam = y % 4 === 3 || (x + (row % 2) * 4) % 8 === 0;
        px(x, y, seam ? 200 : 150 + Math.floor(r() * 40));
      }
    },
    grass: (px, r) => {
      for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
        const v = r();
        px(x, y, v < 0.1 ? 200 : v < 0.4 ? 225 : 240 + Math.floor(r() * 15));
      }
    },
  };

  const textures = new Map();
  function texture(name, repeatX = 1, repeatY = 1) {
    const key = `${name}-${repeatX}-${repeatY}`;
    if (textures.has(key)) return textures.get(key);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = SIZE;
    const ctx = canvas.getContext('2d');
    const random = seeded(name.length * 7919 + name.charCodeAt(0));
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, SIZE, SIZE);
    patterns[name]((x, y, v) => {
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, 1, 1);
    }, random);
    const tex = new THREE.CanvasTexture(canvas);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestMipmapLinearFilter;
    tex.encoding = THREE.sRGBEncoding;
    if (repeatX !== 1 || repeatY !== 1) {
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(repeatX, repeatY);
    }
    textures.set(key, tex);
    return tex;
  }

  const materials = new Map();
  // Materiale med farve og mønster. repeat > 1 gentager mønstret (til gulve og vægge)
  V.material = function (color, pattern = 'grain', repeatX = 1, repeatY = 1) {
    const key = `${color}-${pattern}-${repeatX}-${repeatY}`;
    if (!materials.has(key)) {
      materials.set(key, new THREE.MeshLambertMaterial({ color, map: pattern ? texture(pattern, repeatX, repeatY) : null }));
    }
    return materials.get(key);
  };

  // En kasse: box(bredde, højde, dybde, farve, x, y, z, mønster)
  V.box = function (w, h, d, color, x = 0, y = 0, z = 0, pattern) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), V.material(color, pattern));
    mesh.position.set(x, y, z);
    return mesh;
  };

  // En kasse der lyser (lamper, ild)
  V.glowBox = function (w, h, d, color, x = 0, y = 0, z = 0) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color }));
    mesh.position.set(x, y, z);
    return mesh;
  };

  V.group = function (...children) {
    const g = new THREE.Group();
    if (children.length) g.add(...children);
    return g;
  };

  // En gruppe der kan dreje om et punkt (fx en arm om skulderen)
  V.pivot = function (x, y, z, ...children) {
    const g = V.group(...children);
    g.position.set(x, y, z);
    return g;
  };

  // --- Tekst ---
  function fitText(ctx, lines, width, height, maxSize = 110) {
    let size = Math.min(height / (lines.length + 0.4), maxSize);
    const font = () => `bold ${size}px "Trebuchet MS", "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
    ctx.font = font();
    while (size > 10 && lines.some((l) => ctx.measureText(l).width > width - 40)) {
      size -= 3;
      ctx.font = font();
    }
    return size;
  }

  // Et skilt med tekst på forsiden: textSign(['Linje 1', 'Linje 2'], { width, height })
  V.textSign = function (lines, { width = 2, height = 0.6, bg = '#7a4b25', color = '#fff8e8' } = {}) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = Math.round((512 * height) / width);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.lineWidth = 12;
    ctx.strokeRect(6, 6, canvas.width - 12, canvas.height - 12);
    const list = Array.isArray(lines) ? lines : [lines];
    const size = fitText(ctx, list, canvas.width, canvas.height);
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    list.forEach((line, i) => ctx.fillText(line, canvas.width / 2, canvas.height / 2 + (i - (list.length - 1) / 2) * size * 1.1));
    const tex = new THREE.CanvasTexture(canvas);
    tex.encoding = THREE.sRGBEncoding;
    const front = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map: tex }));
    front.position.z = 0.035;
    const sign = V.group(V.box(width + 0.1, height + 0.1, 0.06, 0x5a3a1e), front);
    return sign;
  };

  // Et skilt der altid vender mod én, og som kan tegnes om: label.set(['Linje 1', 'Linje 2'], fremskridt 0-1)
  V.label = function (worldWidth = 1.6, lines = 2) {
    const canvas = document.createElement('canvas');
    canvas.width = 384;
    canvas.height = 64 * lines + 24;
    const ctx = canvas.getContext('2d');
    const tex = new THREE.CanvasTexture(canvas);
    tex.encoding = THREE.sRGBEncoding;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: true, transparent: true }));
    sprite.scale.set(worldWidth, (worldWidth * canvas.height) / canvas.width, 1);
    let last = '';
    return {
      sprite,
      set(textLines, progress = null, bg = 'rgba(40,30,20,0.82)') {
        const key = textLines.join('|') + (progress === null ? '' : Math.round(progress * 40)) + bg;
        if (key === last) return;
        last = key;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = bg;
        const r = 22;
        ctx.beginPath();
        ctx.roundRect(4, 4, canvas.width - 8, canvas.height - 8, r);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const rowH = (canvas.height - (progress === null ? 12 : 30)) / textLines.length;
        textLines.forEach((line, i) => {
          ctx.font = `bold ${i === 0 ? 40 : 34}px "Trebuchet MS", "Apple Color Emoji", sans-serif`;
          let size = i === 0 ? 40 : 34;
          while (ctx.measureText(line).width > canvas.width - 30 && size > 14) {
            size -= 2;
            ctx.font = `bold ${size}px "Trebuchet MS", "Apple Color Emoji", sans-serif`;
          }
          ctx.fillText(line, canvas.width / 2, 8 + rowH * (i + 0.5));
        });
        if (progress !== null) {
          ctx.fillStyle = 'rgba(255,255,255,0.25)';
          ctx.fillRect(30, canvas.height - 28, canvas.width - 60, 12);
          ctx.fillStyle = '#7ddc6a';
          ctx.fillRect(30, canvas.height - 28, (canvas.width - 60) * Math.min(1, progress), 12);
        }
        tex.needsUpdate = true;
      },
    };
  };

  // --- Varer ---
  // Små figurer af hver vare. De ligger ned, så de kan stables.
  const GOOD_MODELS = {
    wood: () => [V.box(0.55, 0.2, 0.2, 0x8b5a2b, 0, 0.1, 0, 'bark'), V.box(0.02, 0.16, 0.16, 0xd9b37a, 0.28, 0.1, 0), V.box(0.02, 0.16, 0.16, 0xd9b37a, -0.28, 0.1, 0)],
    ore: () => [V.box(0.26, 0.2, 0.24, 0x7a706a, 0, 0.1, 0, 'stone'), V.box(0.06, 0.05, 0.05, 0xb5652e, 0.06, 0.2, 0.04)],
    sword: () => [V.box(0.46, 0.05, 0.08, 0xe0bd85, 0.08, 0.03, 0), V.box(0.04, 0.06, 0.24, 0x8b5a2b, -0.17, 0.03, 0), V.box(0.14, 0.05, 0.05, 0x5a3a1e, -0.26, 0.03, 0)],
    planks: () => [V.box(0.6, 0.06, 0.2, 0xd9a86c, 0, 0.03, 0, 'planks')],
    birdhouse: () => [
      V.box(0.3, 0.28, 0.3, 0xc8874a, 0, 0.14, 0, 'planks'),
      V.box(0.36, 0.05, 0.22, 0xc0392b, 0, 0.33, 0.08),
      V.box(0.36, 0.05, 0.22, 0xc0392b, 0, 0.33, -0.08),
      V.box(0.08, 0.08, 0.02, 0x222222, 0, 0.18, 0.16),
    ],
    iron: () => [V.box(0.32, 0.1, 0.15, 0xaab2bc, 0, 0.05, 0), V.box(0.26, 0.03, 0.1, 0xc9d0d8, 0, 0.11, 0)],
    wheel: () => [V.box(0.28, 0.07, 0.28, 0x2b2b2b, 0, 0.035, 0), V.box(0.1, 0.09, 0.1, 0xc0c0c0, 0, 0.045, 0)],
    skateboard: () => [
      V.box(0.62, 0.04, 0.2, 0xe0533d, 0, 0.09, 0),
      ...[[-0.2, -0.07], [-0.2, 0.07], [0.2, -0.07], [0.2, 0.07]].map(([x, z]) => V.box(0.06, 0.06, 0.04, 0xf2e6c8, x, 0.04, z)),
    ],
    bike: () => [
      V.box(0.38, 0.38, 0.05, 0x222222, -0.32, 0.19, 0), V.box(0.38, 0.38, 0.05, 0x222222, 0.32, 0.19, 0),
      V.box(0.6, 0.05, 0.05, 0x2f6fd8, 0, 0.36, 0), V.box(0.05, 0.3, 0.05, 0x2f6fd8, -0.1, 0.48, 0),
      V.box(0.2, 0.04, 0.08, 0x333333, -0.1, 0.64, 0), V.box(0.05, 0.36, 0.05, 0x2f6fd8, 0.3, 0.5, 0),
      V.box(0.04, 0.04, 0.34, 0x333333, 0.3, 0.68, 0),
    ],
  };
  const sizes = {};
  V.goodModel = function (id) {
    const g = V.group(...GOOD_MODELS[id]());
    return g;
  };
  // Hvor stor en vare er (bredde, højde, dybde)
  V.goodSize = function (id) {
    if (!sizes[id]) {
      const b = new THREE.Box3().setFromObject(V.goodModel(id));
      sizes[id] = { w: b.max.x - b.min.x, h: b.max.y - b.min.y, d: b.max.z - b.min.z };
    }
    return sizes[id];
  };

  // Hvor de n første ting skal ligge, når de stables på et område (bredde x dybde)
  V.stackPositions = function (id, width, depth, count, maxLayers = 99) {
    const s = V.goodSize(id);
    const gap = 0.03;
    const cols = Math.max(1, Math.floor(width / (s.w + gap)));
    const rows = Math.max(1, Math.floor(depth / (s.d + gap)));
    const out = [];
    for (let i = 0; i < count; i++) {
      const layer = Math.floor(i / (cols * rows));
      if (layer >= maxLayers) break;
      const k = i % (cols * rows);
      const c = k % cols;
      const r = Math.floor(k / cols);
      out.push(new THREE.Vector3(
        (c - (cols - 1) / 2) * (s.w + gap),
        layer * (s.h + 0.01),
        (r - (rows - 1) / 2) * (s.d + gap),
      ));
    }
    return out;
  };

  // En bunke varer der kan vise et vist antal: pile.show(id, n)
  V.pile = function (width, depth, maxShown, maxLayers = 99) {
    const group = V.group();
    let shownId = null;
    let shownN = -1;
    const items = [];
    return {
      group,
      show(id, n) {
        n = Math.min(n, maxShown);
        if (id === shownId && n === shownN) return;
        if (id !== shownId) {
          for (const it of items) group.remove(it);
          items.length = 0;
          shownId = id;
          if (id) {
            for (const p of V.stackPositions(id, width, depth, maxShown, maxLayers)) {
              const m = V.goodModel(id);
              m.position.copy(p);
              m.visible = false;
              items.push(m);
              group.add(m);
            }
          }
        }
        shownN = n;
        items.forEach((m, i) => { m.visible = i < n; });
      },
    };
  };

  // --- Personer ---
  // personModel({ shirt, pants, skin, hair }) giver en figur, der kigger mod +Z
  V.person = function ({ shirt = 0x2f6fd8, pants = 0x34508f, skin = 0xf2c49b, hair = 0x5a3a1e, hat = null, height = 1 } = {}) {
    const legL = V.pivot(-0.13, 0.75, 0, V.box(0.22, 0.6, 0.26, pants, 0, -0.3, 0), V.box(0.24, 0.16, 0.3, 0x3a2a1a, 0, -0.66, 0.03));
    const legR = V.pivot(0.13, 0.75, 0, V.box(0.22, 0.6, 0.26, pants, 0, -0.3, 0), V.box(0.24, 0.16, 0.3, 0x3a2a1a, 0, -0.66, 0.03));
    const body = V.box(0.56, 0.62, 0.32, shirt, 0, 1.06, 0);
    const armL = V.pivot(-0.36, 1.32, 0, V.box(0.16, 0.56, 0.2, shirt, 0, -0.24, 0), V.box(0.15, 0.13, 0.17, skin, 0, -0.56, 0));
    const armR = V.pivot(0.36, 1.32, 0, V.box(0.16, 0.56, 0.2, shirt, 0, -0.24, 0), V.box(0.15, 0.13, 0.17, skin, 0, -0.56, 0));
    const head = V.pivot(0, 1.62, 0,
      V.box(0.42, 0.42, 0.42, skin),
      V.box(0.44, 0.12, 0.44, hair, 0, 0.18, 0),
      V.box(0.44, 0.3, 0.08, hair, 0, 0.06, -0.19),
      V.box(0.07, 0.07, 0.02, 0x222222, -0.1, 0.03, 0.21),
      V.box(0.07, 0.07, 0.02, 0x222222, 0.1, 0.03, 0.21),
      V.box(0.14, 0.03, 0.02, 0xa0522d, 0, -0.1, 0.21),
    );
    if (hat) head.add(V.box(0.48, 0.14, 0.48, hat, 0, 0.27, 0), V.box(0.48, 0.04, 0.2, hat, 0, 0.21, 0.3));
    // Det personen bærer, ligger foran maven
    const hands = V.pivot(0, 0.95, 0.32);
    const group = V.group(legL, legR, body, armL, armR, head, hands);
    group.scale.setScalar(height);
    return { group, legL, legR, armL, armR, head, hands };
  };
})();
