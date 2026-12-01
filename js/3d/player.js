// Dig: gå med WASD (eller piletasterne), kig med musen, brug ting med E og R.
// På en iPad går man med joysticket og kigger ved at trække med fingeren (se js/touch.js).
// Man ser gennem sine egne øjne, ligesom i Andejagt.

(function () {
  const cfg = CONFIG.player;
  const down = new Set();
  const pressed = new Set();
  let mouseDX = 0;
  let mouseDY = 0;
  let dragging = false;
  // Fra iPad-styringen: joysticket (-1 til 1) og hvor meget man har kigget med fingeren
  const stick = { x: 0, y: 0 };
  let lookX = 0;
  let lookY = 0;

  addEventListener('keydown', (e) => {
    if (!down.has(e.code)) pressed.add(e.code);
    down.add(e.code);
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
  });
  addEventListener('keyup', (e) => down.delete(e.code));
  addEventListener('blur', () => down.clear());
  addEventListener('mousemove', (e) => {
    // Musen er låst (normalt), eller man trækker med knappen nede (hvis låsen ikke virker)
    if (document.pointerLockElement || dragging) {
      mouseDX += e.movementX || 0;
      mouseDY += e.movementY || 0;
    }
  });
  addEventListener('mousedown', (e) => {
    if (e.target.tagName === 'CANVAS') dragging = !document.pointerLockElement;
  });
  addEventListener('mouseup', () => { dragging = false; });

  const pos = new THREE.Vector3();
  let yaw = 0;
  let pitch = 0;
  let phase = 0;
  const ray = new THREE.Raycaster();
  const center = new THREE.Vector2(0, 0);
  let target = null;

  // Det man bærer vises nederst til højre i synsfeltet
  const hands = V.group();
  hands.position.set(0.42, -0.42, -0.85);
  hands.rotation.set(0.25, -0.35, 0);
  let handsKey = '';
  function showHands() {
    const c = G.state.carry;
    const key = c ? `${c.good}:${Math.min(c.n, 6)}` : '';
    if (key === handsKey) return;
    handsKey = key;
    hands.clear();
    if (!c) return;
    const h = V.goodSize(c.good).h;
    for (let i = 0; i < Math.min(c.n, 6); i++) {
      const m = V.goodModel(c.good);
      m.scale.setScalar(0.55);
      m.position.set((i % 2) * 0.03, i * h * 0.55, 0);
      hands.add(m);
    }
  }

  G.player = {
    init() {
      V.camera.add(hands);
      const p = G.state.player ?? V.layout.start;
      pos.set(p.x, 0, p.z);
      yaw = p.yaw ?? 0;
    },

    get target() { return target; },

    // Flyt dig et andet sted hen (bruges også til test)
    teleport(x, z, newYaw = yaw, newPitch = 0) {
      pos.set(x, 0, z);
      yaw = newYaw;
      pitch = newPitch;
    },

    // Husk hvor man står, når spillet gemmes
    remember() {
      G.state.player = { x: pos.x, z: pos.z, yaw };
    },

    clearKeys() {
      down.clear();
      pressed.clear();
      mouseDX = mouseDY = 0;
      stick.x = stick.y = 0;
      lookX = lookY = 0;
    },

    // --- Til iPad-styringen ---
    // Joysticket: x er højre/venstre, y er tilbage/frem (op på skærmen er minus)
    setStick(x, y) {
      stick.x = x;
      stick.y = y;
    },
    // Kig rundt (i pixels, som fingeren er flyttet)
    look(dx, dy) {
      lookX += dx * CONFIG.touch.lookSpeed;
      lookY += dy * CONFIG.touch.lookSpeed;
    },
    // Som at trykke på en tast (fx 'KeyE')
    press(code) {
      pressed.add(code);
    },

    update(dt, active) {
      if (active) {
        yaw -= mouseDX * cfg.mouseSensitivity + lookX;
        pitch -= mouseDY * cfg.mouseSensitivity + lookY;
        pitch = Math.max(-1.45, Math.min(1.45, pitch));

        const fx = -Math.sin(yaw);
        const fz = -Math.cos(yaw);
        let mx = 0;
        let mz = 0;
        if (down.has('KeyW') || down.has('ArrowUp')) { mx += fx; mz += fz; }
        if (down.has('KeyS') || down.has('ArrowDown')) { mx -= fx; mz -= fz; }
        if (down.has('KeyD') || down.has('ArrowRight')) { mx -= fz; mz += fx; }
        if (down.has('KeyA') || down.has('ArrowLeft')) { mx += fz; mz -= fx; }
        let len = Math.hypot(mx, mz);
        let speed = down.has('ShiftLeft') || down.has('ShiftRight') ? cfg.runSpeed : cfg.walkSpeed;

        // Joysticket på iPad: jo længere man trækker, jo hurtigere går man
        const push = Math.min(1, Math.hypot(stick.x, stick.y));
        if (len === 0 && push > 0.15) {
          const ahead = -stick.y;
          const side = stick.x;
          mx = fx * ahead - fz * side;
          mz = fz * ahead + fx * side;
          len = Math.hypot(mx, mz);
          speed = push >= CONFIG.touch.runAt ? cfg.runSpeed : cfg.walkSpeed * Math.min(1, push / 0.6);
        }

        if (len > 0) {
          pos.x += (mx / len) * speed * dt;
          pos.z += (mz / len) * speed * dt;
          V.pushOut(pos, 0.35);
          phase += dt * speed * 2.2;
        }

        // Hvad kigger man på?
        ray.setFromCamera(center, V.camera);
        ray.far = cfg.reach + 0.5;
        const hits = ray.intersectObjects(V.interactables.filter((it) => !it.visible || it.visible()).map((it) => it.hit), false);
        target = hits.length ? hits[0].object.userData.interact : null;

        if (pressed.has('KeyE') && target?.use) target.use();
        if (pressed.has('KeyR') && target?.alt) target.alt();
        if (pressed.has('KeyE') || pressed.has('KeyR')) G.ui.render(true);
      }
      mouseDX = mouseDY = 0;
      lookX = lookY = 0;
      pressed.clear();

      const bob = Math.abs(Math.sin(phase)) * 0.04;
      V.camera.position.set(pos.x, cfg.eyeHeight + bob, pos.z);
      V.camera.rotation.set(pitch, yaw, 0, 'YXZ');
      showHands();
    },
  };
})();
