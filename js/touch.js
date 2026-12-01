// Styring på iPad (og andre skærme man trykker på):
// - Venstre side af skærmen: et joystick dukker op, der hvor tommelfingeren rører. Træk for at gå.
// - Højre side: træk med fingeren for at kigge rundt.
// - Knapperne nederst til højre: ✋ er som E, ➕ er som R, og ⏸️ holder pause.
// Knapperne vises kun, når <body> har klassen "touch". Den sættes, så snart man trykker
// på skærmen, og fjernes igen, hvis man klikker med en rigtig mus.

(function () {
  const $ = (id) => document.getElementById(id);
  const body = document.body;

  // Har skærmen touch fra starten, viser vi knapperne med det samme
  if (navigator.maxTouchPoints > 0 && matchMedia('(any-pointer: coarse)').matches) body.classList.add('touch');
  document.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch' || e.pointerType === 'pen') body.classList.add('touch');
    else if (e.pointerType === 'mouse') body.classList.remove('touch');
  }, true);

  // Ingen zoom med to fingre i Safari
  document.addEventListener('gesturestart', (e) => e.preventDefault());

  const zone = $('touch-zone');
  const stickEl = $('stick');
  const knob = $('stick-knob');
  let stickId = null;     // Hvilken finger styrer joysticket
  let stickX = 0;
  let stickY = 0;
  let lookId = null;      // Hvilken finger kigger rundt
  let lookX = 0;
  let lookY = 0;

  function moveStick(x, y) {
    const size = CONFIG.touch.stickSize;
    let dx = x - stickX;
    let dy = y - stickY;
    const len = Math.hypot(dx, dy);
    if (len > size) {
      dx = (dx / len) * size;
      dy = (dy / len) * size;
    }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    G.player.setStick(dx / size, dy / size);
  }

  zone.addEventListener('touchstart', (e) => {
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (t.clientX < innerWidth * 0.45 && stickId === null) {
        stickId = t.identifier;
        stickX = t.clientX;
        stickY = t.clientY;
        stickEl.style.left = `${stickX}px`;
        stickEl.style.top = `${stickY}px`;
        stickEl.classList.add('active');
        moveStick(stickX, stickY);
      } else if (lookId === null) {
        lookId = t.identifier;
        lookX = t.clientX;
        lookY = t.clientY;
      }
    }
  }, { passive: false });

  zone.addEventListener('touchmove', (e) => {
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (t.identifier === stickId) moveStick(t.clientX, t.clientY);
      if (t.identifier === lookId) {
        G.player.look(t.clientX - lookX, t.clientY - lookY);
        lookX = t.clientX;
        lookY = t.clientY;
      }
    }
  }, { passive: false });

  function release(e) {
    for (const t of e.changedTouches) {
      if (t.identifier === stickId) {
        stickId = null;
        stickEl.classList.remove('active');
        knob.style.transform = '';
        G.player.setStick(0, 0);
      }
      if (t.identifier === lookId) lookId = null;
    }
  }
  zone.addEventListener('touchend', release);
  zone.addEventListener('touchcancel', release);

  // Knapperne reagerer, så snart fingeren rører dem
  function touchButton(id, onPress) {
    const el = $(id);
    el.addEventListener('touchstart', (e) => {
      e.preventDefault();
      el.classList.add('down');
      onPress();
    }, { passive: false });
    const up = () => el.classList.remove('down');
    el.addEventListener('touchend', up);
    el.addEventListener('touchcancel', up);
  }
  touchButton('touch-e', () => G.player.press('KeyE'));
  touchButton('touch-r', () => G.player.press('KeyR'));
  touchButton('touch-pause', () => G.ui.pause());
})();
