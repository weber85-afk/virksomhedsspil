// Mål og milepæle: der er altid et "næste mål" med et tip, og en lang liste at arbejde hen imod.
// Nye mål tilføjes bare i listen. check() siger om målet er nået.

const GOALS = [
  { id: 'load', text: 'Læg træ i snittebænken', tip: 'Gå hen til træet 🪵 på lageret og tryk E. Gå så hen til snittebænken 🔪 og tryk E igen', reward: 20, check: (s) => s.stats.loaded >= 1 },
  { id: 'firstSword', text: 'Lav dit første træsværd', tip: 'Snittebænken laver selv sværd, når der er træ i den. Vent lidt', reward: 30, check: (s) => (s.stats.made.sword ?? 0) >= 1 },
  { id: 'shelf', text: 'Stil sværd på en hylde i butikken', tip: 'Tag sværdene ud af snittebænken med E. Gå ind i butikken og tryk E ved en hylde', reward: 50, check: (s) => s.stats.shelved >= 1 },
  { id: 'sell10', text: 'Sælg 10 træsværd', tip: 'Kunderne kommer selv og køber fra hylderne. Hold dem fyldt!', reward: 80, check: (s) => (s.stats.sold.sword ?? 0) >= 10 },
  { id: 'buyWood', text: 'Køb mere træ', tip: 'Tryk R ved træet på lageret. Eller køb på computeren 💻', reward: 30, check: (s) => (s.stats.bought.wood ?? 0) >= 1 },
  { id: 'secondBench', text: 'Køb en snittebænk mere', tip: 'Gå hen til en ledig plads i værkstedet og tryk E', reward: 100, check: (s) => s.machines.filter((m) => m.type === 'bench').length >= 2 },
  { id: 'hire', text: 'Ansæt en hjælper', tip: 'Gå hen til computeren 💻. Hjælpere bærer varer for dig', reward: 100, check: (s) => s.stats.hired >= 1 },
  { id: 'saw', text: 'Forsk i savværket', tip: 'På computeren under Forskning. Forskning giver nye maskiner og varer', reward: 100, check: (s) => s.research.done.includes('saw') },
  { id: 'birdhouse', text: 'Lav 5 fuglehuse', tip: 'Fuglehuse laves af planker. Planker laves af træ på savværket', reward: 250, check: (s) => (s.stats.made.birdhouse ?? 0) >= 5 },
  { id: 'shopWorker', text: 'Sæt en hjælper i butikken', tip: 'På computeren under Medarbejdere. Så fylder hjælperen selv hylderne op', reward: 150, check: (s) => s.workers.some((w) => w.place === 'shop') },
  { id: 'money2000', text: 'Hav 2.000 kr på én gang', tip: 'Fuglehuse giver mange flere penge end sværd!', reward: 200, check: (s) => s.money >= 2000 },
  { id: 'regular', text: 'Få en fast kunde', tip: 'Faste kunder kommer, når dit omdømme ⭐ er over 60. Hold hylderne fyldt!', reward: 200, check: (s) => s.regulars.unlocked.length >= 1 },
  { id: 'contract', text: 'Klar en stor kontrakt', tip: 'Forsk i store kontrakter, og tag imod en aftale på opslagstavlen 📋', reward: 400, check: (s) => s.stats.contractsDone >= 1 },
  { id: 'iron', text: 'Lav 10 stykker jern', tip: 'Forsk i metal og køb en smelteovn', reward: 300, check: (s) => (s.stats.made.iron ?? 0) >= 10 },
  { id: 'staff4', text: 'Hav 4 hjælpere', tip: 'Flere hjælpere = mere bliver båret, og du kan bygge en stor fabrik', reward: 300, check: (s) => s.workers.length >= 4 },
  { id: 'skate', text: 'Lav dit første skateboard', tip: 'Skateboards laves af planker og hjul', reward: 500, check: (s) => (s.stats.made.skateboard ?? 0) >= 1 },
  { id: 'level3', text: 'Bliv et "Stort værksted"', tip: 'Tjen flere penge i alt', reward: 500, check: () => G.companyLevel() >= 2 },
  { id: 'bike', text: 'Lav din første cykel', tip: 'Cykler er den dyreste vare!', reward: 1000, check: (s) => (s.stats.made.bike ?? 0) >= 1 },
  { id: 'city', text: 'Åbn en butik i en ny by', tip: 'Forsk i ekspansion, og se under Udvidelse på computeren', reward: 1000, check: (s) => s.cities.length >= 2 },
  { id: 'contracts10', text: 'Klar 10 store kontrakter', tip: 'Kontrakter giver bonus, hvis du når dem i tide', reward: 2000, check: (s) => s.stats.contractsDone >= 10 },
  { id: 'value50k', text: 'Gør virksomheden 50.000 kr værd', tip: 'Værdien er penge, maskiner og lager tilsammen', reward: 3000, check: () => G.companyValue() >= 50000 },
  { id: 'allResearch', text: 'Forsk i alt', tip: 'Se under Forskning på computeren', reward: 5000, check: (s) => s.research.done.length >= Object.keys(CONFIG.research).length },
  { id: 'empire', text: 'Byg et imperium', tip: 'Tjen 1.000.000 kr i alt', reward: 25000, check: () => G.companyLevel() >= CONFIG.levels.length - 1 },
];

G.goals = GOALS;
G.nextGoal = () => GOALS.find((g) => !G.state.goalsDone.includes(g.id));

G.checkGoals = function () {
  const s = G.state;
  for (const g of GOALS) {
    if (s.goalsDone.includes(g.id) || !g.check(s)) continue;
    s.goalsDone.push(g.id);
    G.addMoney(g.reward, 'belønninger');
    G.message(`🏆 Mål klaret: ${g.text}! Belønning: ${G.fmt(g.reward)}`, 'goal');
    G.ui?.celebrate();
  }
};

let lastLevel = null;
G.checkLevel = function () {
  const level = G.companyLevel();
  if (lastLevel !== null && level > lastLevel) {
    G.message(`🎊 Din virksomhed er nu et ${CONFIG.levels[level].title.toLowerCase()}!`, 'goal');
    G.ui?.celebrate();
  }
  lastLevel = level;
};
