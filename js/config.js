// =====================================================================
//  ALLE TAL I SPILLET
//  Her kan priser, tider, løn og meget mere justeres.
//  Gem filen og genindlæs siden for at se ændringen.
// =====================================================================

const CONFIG = {
  // --- Start ---
  startMoney: 300,
  startReputation: 50,      // Omdømme fra 0 til 100
  dayLength: 40,            // Sekunder en spildag varer
  autosaveSeconds: 10,

  // --- Dig ---
  player: {
    walkSpeed: 4.5,
    runSpeed: 7.5,          // Med Shift
    eyeHeight: 1.6,
    reach: 3.5,             // Hvor langt væk man kan bruge ting med E
    mouseSensitivity: 0.0022,
  },
  // --- Styring på iPad og andre skærme man trykker på ---
  touch: {
    lookSpeed: 0.006,       // Hvor hurtigt man kigger rundt, når man trækker med fingeren
    stickSize: 60,          // Hvor langt joysticket kan trækkes (i pixels)
    runAt: 0.9,             // Trækker man joysticket næsten helt ud, løber man
  },
  carry: { max: 10, trolleyMax: 25 },   // Hvor mange ting man kan bære (25 med trækvogn)

  // --- Varer ---
  // raw = råvare man køber. basePrice = normal pris på markedet.
  // demand = hvor gerne kunderne vil købe varen (0 = aldrig: varen bruges kun til at lave andre ting)
  goods: {
    wood: { name: 'Træ', emoji: '🪵', raw: true, basePrice: 4, demand: 0 },
    ore: { name: 'Jernmalm', emoji: '🪨', raw: true, basePrice: 6, demand: 0 },
    sword: { name: 'Træsværd', emoji: '⚔️', basePrice: 30, demand: 3 },
    planks: { name: 'Planker', emoji: '🟫', basePrice: 11, demand: 0 },
    birdhouse: { name: 'Fuglehus', emoji: '🏠', basePrice: 95, demand: 2 },
    iron: { name: 'Jern', emoji: '🔩', basePrice: 38, demand: 0 },
    wheel: { name: 'Hjul', emoji: '⚙️', basePrice: 25, demand: 0 },
    skateboard: { name: 'Skateboard', emoji: '🛹', basePrice: 260, demand: 2 },
    bike: { name: 'Cykel', emoji: '🚲', basePrice: 640, demand: 1.2 },
  },

  // --- Maskiner ---
  // Hver maskine laver én ting: input -> output på 'time' sekunder.
  // research = hvilken forskning der skal til, før man kan købe den.
  machines: {
    bench: { name: 'Snittebænk', emoji: '🔪', price: 200, input: { wood: 2 }, output: { sword: 1 }, time: 4 },
    saw: { name: 'Savværk', emoji: '🪚', price: 450, research: 'saw', input: { wood: 3 }, output: { planks: 2 }, time: 5 },
    carpenter: { name: 'Snedkerbord', emoji: '🔨', price: 700, research: 'birdhouse', input: { planks: 3 }, output: { birdhouse: 1 }, time: 8 },
    furnace: { name: 'Smelteovn', emoji: '🔥', price: 1000, research: 'metal', input: { ore: 2 }, output: { iron: 1 }, time: 6 },
    lathe: { name: 'Drejebænk', emoji: '⚙️', price: 1200, research: 'wheels', input: { iron: 1 }, output: { wheel: 2 }, time: 6 },
    skateShop: { name: 'Skateværksted', emoji: '🛹', price: 1800, research: 'skateboard', input: { planks: 2, wheel: 4 }, output: { skateboard: 1 }, time: 10 },
    bikeShop: { name: 'Cykelfabrik', emoji: '🚲', price: 3500, research: 'bike', input: { iron: 3, wheel: 2 }, output: { bike: 1 }, time: 14 },
  },
  machineInputMax: 20,        // Hvor mange af hver råvare der kan ligge i en maskine
  machineOutputMax: 12,       // Hvor mange færdige ting maskinen kan have, før den skal tømmes
  machineUpgradePrice: 0.6,   // Opgradering koster maskinens pris × dette × niveau
  machineUpgradeSpeed: 0.25,  // Hvert niveau gør maskinen 25% hurtigere
  maxMachineLevel: 5,

  // --- Lager ---
  startStorage: 100,          // Hvor mange ting der kan være på lageret
  rawQuickBuy: 10,            // R ved en råvare-palle køber så mange

  // --- Hylder i butikken ---
  shelves: { count: 4, capacity: 10, bigCapacity: 20 },

  // --- Marked ---
  market: {
    trendMin: 0.7,            // Priserne svinger mellem 70% ...
    trendMax: 1.45,           // ... og 145% af normalprisen
    trendChange: 0.08,        // Hvor meget de kan ændre sig på en dag
    saturationSales: 60,      // Sælger man så mange på kort tid, falder prisen meget
    wholesale: 0.65,          // Grossisten betaler kun 65% af prisen (men køber med det samme)
    rawTrendMin: 0.85,
    rawTrendMax: 1.25,
  },

  // --- Kunder ---
  customers: {
    perDay: 8,                // Kunder pr. dag i starten
    maxPerVisit: 2,           // En kunde køber 1-2 ting
    reputationHappy: 1,       // Omdømme for en glad kunde
    reputationSad: 1,         // Omdømme man mister, når en kunde går forgæves
    maxSadPerDay: 3,          // Højst så mange forgæves kunder koster omdømme pr. dag
    maxInShop: 8,             // Højst så mange kunder i butikken på én gang
    walkSpeed: 1.9,
    notOnShelf: 0.25,         // Kunderne spørger sjældnere efter varer, der ikke står på hylderne
  },
  regulars: [
    { name: 'Bager Bent', emoji: '👨‍🍳', wants: 'sword', min: 3, max: 6 },
    { name: 'Fru Hansen', emoji: '👵', wants: 'birdhouse', min: 1, max: 3 },
    { name: 'Skater-Sofie', emoji: '🧑‍🎤', wants: 'skateboard', min: 1, max: 2 },
    { name: 'Smeden Svend', emoji: '🧔', wants: 'iron', min: 4, max: 8 },
    { name: 'Postbud Per', emoji: '📮', wants: 'bike', min: 1, max: 1 },
  ],
  regularBonus: 1.25,         // Faste kunder betaler 25% ekstra
  regularEveryDays: 3,
  regularReputation: 60,      // Omdømme der skal til, før faste kunder kommer
  contracts: {
    everyDays: 2,             // En ny kontrakt-mulighed hver 2. dag
    maxOffers: 3,
    payFactor: 1.3,           // Betaler 30% mere end markedsprisen
    bonusFactor: 0.4,         // Bonus hvis man leverer til tiden
    fineFactor: 0.25,         // Bøde hvis man ikke når det
    minDays: 4,
    maxDays: 8,
  },
  contractClients: ['Skolen', 'Byens festkomité', 'Legetøjsbutikken', 'Spejderne', 'Sportsklubben', 'Kommunen', 'Hotellet'],

  // --- Medarbejdere ---
  skills: {
    fast: { name: 'Hurtig', emoji: '⚡', text: 'Løber hurtigt og får maskinen til at køre hurtigere' },
    careful: { name: 'Omhyggelig', emoji: '✨', text: 'Laver nogle gange en ekstra vare ved maskinen' },
    seller: { name: 'Sælger', emoji: '💬', text: 'I butikken: flere kunder' },
    researcher: { name: 'Forsker', emoji: '🔬', text: 'I laboratoriet: hurtigere forskning' },
  },
  staff: {
    minWage: 20,              // Løn pr. dag
    maxWage: 55,
    candidates: 4,            // Ansøgere på listen
    daysToLevel: 4,           // Dage før en medarbejder bliver bedre
    maxLevel: 5,
    levelWage: 4,             // Lønstigning pr. niveau
    walkSpeed: 3.2,           // Hvor hurtigt hjælperne går
    carry: 8,                 // Hvor mange ting en hjælper bærer ad gangen
    enoughInStock: 40,        // Hjælpere laver ikke mere, når der er så mange på lageret
  },
  firstNames: ['Anna', 'Bo', 'Carla', 'Dennis', 'Ella', 'Frej', 'Gry', 'Hugo', 'Ida', 'Jonas', 'Karla', 'Lucas', 'Maja', 'Noah', 'Olga', 'Pelle', 'Rosa', 'Sigurd', 'Tilde', 'Viggo', 'Yasmin', 'Asger'],
  faces: ['👩', '👨', '👧', '👦', '🧑', '👩‍🦰', '👨‍🦱', '👩‍🦳', '🧔', '👱'],

  // --- Forskning ---
  // cost = pris, days = hvor lang tid det tager, needs = hvad der skal forskes i først
  research: {
    saw: { name: 'Savværk', emoji: '🪚', cost: 150, days: 1, text: 'Lav planker af træ', needs: [] },
    sign: { name: 'Skilt på butikken', emoji: '🪧', cost: 200, days: 1, text: '20% flere kunder', needs: [] },
    trolley: { name: 'Trækvogn', emoji: '🛒', cost: 250, days: 1, text: 'Du kan bære 25 ting ad gangen', needs: [] },
    bigShelves: { name: 'Større hylder', emoji: '🗄️', cost: 350, days: 1, text: 'Der kan stå 20 ting på hver hylde', needs: ['sign'] },
    birdhouse: { name: 'Fuglehuse', emoji: '🏠', cost: 300, days: 2, text: 'Lav fuglehuse af planker', needs: ['saw'] },
    sharpTools: { name: 'Skarpere værktøj', emoji: '🪓', cost: 400, days: 2, text: 'Alle maskiner 15% hurtigere', needs: ['saw'] },
    contracts: { name: 'Store kontrakter', emoji: '📜', cost: 500, days: 2, text: 'Firmaer kan bestille store ordrer', needs: ['sign'] },
    metal: { name: 'Metal', emoji: '🔥', cost: 800, days: 2, text: 'Køb jernmalm og smelt det til jern', needs: ['saw'] },
    wheels: { name: 'Hjul', emoji: '⚙️', cost: 700, days: 2, text: 'Drej hjul af jern', needs: ['metal'] },
    autobuy: { name: 'Automatisk indkøb', emoji: '🤖', cost: 900, days: 3, text: 'Råvarer købes selv, når pallen er ved at være tom', needs: ['sharpTools'] },
    bigBank: { name: 'Bankforbindelse', emoji: '🏦', cost: 600, days: 2, text: 'Du kan låne flere penge', needs: ['contracts'] },
    skateboard: { name: 'Skateboards', emoji: '🛹', cost: 1200, days: 3, text: 'Lav skateboards af planker og hjul', needs: ['wheels', 'birdhouse'] },
    quality: { name: 'Kvalitetskontrol', emoji: '🏅', cost: 1500, days: 3, text: 'Alle varer sælges 10% dyrere', needs: ['sharpTools', 'contracts'] },
    autosell: { name: 'Automatisk salg', emoji: '🚚', cost: 1500, days: 3, text: 'Er der over 30 af en vare på lageret, sælges resten selv', needs: ['autobuy'] },
    bike: { name: 'Cykler', emoji: '🚲', cost: 2500, days: 4, text: 'Lav cykler af jern og hjul', needs: ['skateboard'] },
    city: { name: 'Ekspansion', emoji: '🗺️', cost: 3000, days: 4, text: 'Åbn butik i en ny by', needs: ['contracts', 'quality'] },
    superTools: { name: 'Maskiner med motor', emoji: '⚡', cost: 4000, days: 4, text: 'Alle maskiner 25% hurtigere', needs: ['sharpTools', 'metal'] },
  },
  researchSpeedPerResearcher: 0.5,   // Hver forsker gør forskningen 50% hurtigere

  // --- Økonomi ---
  rent: 15,                  // Husleje pr. dag for værkstedet
  rentPerSlot: 3,            // Ekstra husleje pr. maskineplads
  loans: [
    { amount: 500, needs: null },
    { amount: 1500, needs: 'bigBank' },
    { amount: 5000, needs: 'bigBank', minLevel: 3 },
  ],
  loanInterest: 0.1,         // Man betaler 10% ekstra tilbage
  loanDays: 10,              // Lånet betales tilbage over 10 dage
  savingsInterest: 0.01,     // Opsparing giver 1% om dagen
  adPrice: 250,              // Reklame
  adDays: 3,
  adBoost: 1.5,              // 50% flere kunder
  storageUpgrades: [400, 900, 2000, 4500],   // Lagerhal: +150 pladser hver
  storagePerUpgrade: 150,
  rescueMoney: -200,         // Kommer man under dette, hjælper banken med et nødlån

  // --- Udvidelse ---
  slotsStart: 3,
  slotUpgrades: [600, 1500, 3500, 8000],     // Større værksted: +2 pladser hver gang
  slotsPerUpgrade: 2,
  cities: [
    { id: 'home', name: 'Hjemby', emoji: '🏘️', price: 0, customers: 1, rent: 0 },
    { id: 'big', name: 'Storby', emoji: '🏙️', price: 4000, customers: 1.5, rent: 40, needs: 'city' },
    { id: 'coast', name: 'Kystby', emoji: '🏖️', price: 9000, customers: 1.3, rent: 50, needs: 'city', favorite: 'skateboard' },
  ],

  // --- Virksomhedens niveau (ud fra hvor mange penge man har tjent i alt) ---
  levels: [
    { earned: 0, title: 'Lille værksted' },
    { earned: 1500, title: 'Værksted' },
    { earned: 6000, title: 'Stort værksted' },
    { earned: 20000, title: 'Lille fabrik' },
    { earned: 60000, title: 'Fabrik' },
    { earned: 150000, title: 'Stor fabrik' },
    { earned: 400000, title: 'Koncern' },
    { earned: 1000000, title: 'Imperium' },
  ],

  // --- Tilfældige begivenheder ---
  eventEveryDays: [2, 4],    // En begivenhed hver 2.-4. dag
};
