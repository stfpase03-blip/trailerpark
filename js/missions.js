// Alle Aufträge: die Geschichte mit Ralle, Tina und Opa Kalle und je eine Reihe für deine Kumpels in den Gangs
// kind: paket (to), bring (item, n), auto, ueberfall (at, gang, foes), tour (stops), rennen (at, secs),
//       holen (at, thing: hinfahren, einsammeln, zurückbringen), fahrt (at: der Auftraggeber fährt mit), taschen (gang, n)
const C = 64, at = (cx, cz) => ({ x: cx * C + 36, z: cz * C + 36 });
export const SPOT = {
  park: { x: 36, z: 100 }, camp: at(1, 0), baumarkt: at(-1, 0), waffen: at(-1, 1), schrott: at(-2, 0), stadt: { x: 324, z: 30 }, slum: { x: -251, z: -12 }, puff: { x: 100, z: 116 },
  kartell: at(0, -4), geier: at(0, 3), ratten: at(5, 4), zahn: at(-5, -6),
};
const P = SPOT;

export const PALS = {
  mike: { n: 'Kutten-Mike', gang: 'geier', chunk: [1, 4], female: false, voice: 'm2', look: { build: 'belly', beard: true, hair: '#4a3020' } },
  rico: { n: 'Rico', gang: 'kartell', chunk: [1, -4], female: false, voice: 'm1', look: { build: 'slim', beard: false, hair: '#141414' } },
  jule: { n: 'Schlangen-Jule', gang: 'ratten', chunk: [6, 5], female: true, voice: 'f3', look: { beard: false, style: 'bun', hair: '#4fd12f' } },
  dario: { n: 'Don Dario', gang: 'zahn', chunk: [-4, -5], female: false, voice: 'm3', look: { beard: true, hair: '#141414' } },
};

// m(von, Art, Titel, Text, Lohn, Ruf, Rest)
const m = (by, kind, title, text, money, xp, more) => ({ by, kind, title, text, money, xp, ...(kind === 'ueberfall' || kind === 'fahrt' ? { crew: by } : {}), ...more });

export const STORY = [
  m('ralle', 'paket', 'Päckchen für Tina', 'Na, neu im Park? Ich bin Ralle. Bring das Päckchen zu Tina rüber, die schraubt hinten an ihren Karren. Und guck nicht rein.', 30, 50, { to: 'tina' }),
  m('tina', 'auto', 'Eine Karre für Tina', 'Ralle schickt dich? Gut. Ich brauch Teile. Besorg mir irgendeine Karre und fahr sie her. Wo die herkommt, ist mir egal.', 60, 90, { gear: 'brecheisen' }),
  m('tina', 'paket', 'Ersatzteile für Opa Kalle', 'Opa Kalle braucht das Rohr für seine Brennerei. Bring es ihm, bevor er wieder mit Gartenschlauch brennt.', 40, 60, { to: 'kalle' }),
  m('kalle', 'bring', 'Kalles Durst', 'Rohr ist gut. Aber trocken arbeiten kann ich nicht. Bring mir zwei Dosenbier, dann zeig ich dir was.', 20, 60, { item: 'bier', n: 2, supply: { zucker: 4, mais: 4 } }),
  m('ralle', 'ueberfall', 'Der Dealer schuldet Ralle was', 'So ein Dealer hat mich abgezogen. Wir zwei statten dem jetzt einen Besuch ab. Ich komm mit.', 80, 100, { at: 'dealer', foes: 3, gear: 'ring' }),
  m('tina', 'ueberfall', 'Tinas Werkzeug', 'Die Affen von den Red Creek Boys haben mein Werkzeug geklaut. Du und ich, wir holen uns das wieder.', 110, 130, { at: P.kartell, gang: 'kartell', foes: 3 }),
  m('kalle', 'paket', 'Selbstgebrannter für Ralle', 'Die erste Ladung ist fertig. Fahr die Flaschen zu Ralle. Vorsichtig, das Zeug ist leicht entflammbar.', 70, 90, { to: 'ralle', loot: { schnaps: 3 } }),
  m('ralle', 'ueberfall', 'Die große Abrechnung', 'Die Iron Vultures wollen den ganzen Park abkassieren. Heute nicht. Schnapp deine Fäuste, ich bin dabei.', 250, 250, { at: P.geier, gang: 'geier', foes: 5 }),
  m('ralle', 'holen', 'Der verlorene Grill', 'Mein guter Grillrost liegt noch beim Schrotti. Hol ihn mir, sonst gibt das hier nie wieder Würstchen.', 60, 70, { at: P.schrott, thing: 'Grillrost' }),
  m('tina', 'tour', 'Ersatzteil-Runde', 'Ich hab an drei Ecken Teile bestellt. Fahr sie alle ab, Reihenfolge wie ich sie dir sage.', 90, 90, { stops: [P.baumarkt, P.schrott, P.waffen] }),
  m('kalle', 'fahrt', 'Opa will raus', 'Seit drei Jahren sitz ich hier. Fahr mich in die Stadt. Und fahr nicht wie ein Irrer. Na gut, ein bisschen.', 70, 90, { at: P.stadt }),
  m('ralle', 'rennen', 'Bier wird warm', 'Die Kiste Bier steht am Camp und die Sonne knallt. Du hast neunzig Sekunden!', 80, 90, { at: P.camp, secs: 90 }),
  m('tina', 'bring', 'Nervennahrung', 'Ich schraub seit heute früh. Bring mir zwei Grillwürste, sonst schraub ich an dir weiter.', 45, 60, { item: 'wurst', n: 2 }),
  m('kalle', 'holen', 'Kalles Gebiss', 'Frag nicht, wie es dahin gekommen ist. Mein Gebiss liegt drüben im Obdachlosenviertel. Hol es. Mit Handschuhen.', 80, 90, { at: P.slum, thing: 'Gebiss' }),
  m('ralle', 'fahrt', 'Ralle braucht Munition', 'Fahr mich zum Waffen-Willi. Ich will mich nur umgucken. Sagt man so.', 70, 90, { at: P.waffen }),
  m('tina', 'rennen', 'Probefahrt', 'Ich hab was am Vergaser gedreht. Schaff es in zwei Minuten bis in die Stadt, dann weiß ich, dass er läuft.', 140, 120, { at: P.stadt, secs: 120 }),
  m('kalle', 'tour', 'Flaschen-Tour', 'Stammkunden beliefern: Park, Camp und die Damen an der Laterne. In der Reihenfolge, die Damen werden sonst zickig.', 130, 120, { stops: [P.park, P.camp, P.puff] }),
  m('ralle', 'ueberfall', 'Ärger am Schrottplatz', 'Ein paar Typen nehmen den Schrotti aus. Der Schrotti schuldet mir Geld. Also retten wir ihn.', 130, 130, { at: P.schrott, foes: 4 }),
  m('tina', 'holen', 'Der goldene Schraubenschlüssel', 'Mein Vater hat ihn im Revier der Green Snakes verloren. Beim Pokern. Hol ihn zurück.', 150, 140, { at: P.ratten, thing: 'Schraubenschlüssel' }),
  m('kalle', 'taschen', 'Taschengeld', 'Die Jungs von Los Reyes haben mir mal die Rente geklaut. Hau drei von denen um und hol es dir aus ihren Taschen.', 160, 160, { gang: 'zahn', n: 3 }),
  m('ralle', 'bring', 'Party im Park', 'Heute wird gefeiert! Ich brauch sechs Dosenbier. Sechs. Keins weniger.', 90, 90, { item: 'bier', n: 6 }),
  m('tina', 'ueberfall', 'Funkstille', 'Die Green Snakes zapfen unseren Strom an. Ich komm mit und zieh den Stecker, du hältst sie mir vom Leib.', 200, 180, { at: P.ratten, gang: 'ratten', foes: 5 }),
  m('kalle', 'auto', 'Ein Wagen für den Lebensabend', 'Ich will noch einmal Auto fahren. Besorg mir eine Karre. Führerschein? Welcher Führerschein?', 150, 130),
  m('ralle', 'ueberfall', 'Heimspiel', 'Die Red Creek Boys kommen in unseren Park. In UNSEREN Park! Wir empfangen sie.', 260, 240, { at: P.park, gang: 'kartell', foes: 6 }),
];

export const CHAINS = {
  mike: [
    m('mike', 'bring', 'Aufnahmeprüfung', 'Du willst mit den Geiern rumhängen? Erst mal drei Dosenbier auf den Tisch.', 30, 60, { item: 'bier', n: 3 }),
    m('mike', 'holen', 'Die Kutte', 'Irgendein Trottel hat meine zweite Kutte im Obdachlosenviertel liegen lassen. Der Trottel war ich.', 90, 90, { at: P.slum, thing: 'Kutte' }),
    m('mike', 'rennen', 'Geier-Sprint', 'Echte Geier sind schnell. Zwei Minuten bis zur Stadt. Los!', 120, 120, { at: P.stadt, secs: 150 }),
    m('mike', 'ueberfall', 'Schlangenjagd', 'Die Green Snakes haben unsere Bikes angepinkelt. Das klären wir persönlich.', 170, 160, { at: P.ratten, gang: 'ratten', foes: 4 }),
    m('mike', 'tour', 'Schutzrunde', 'Dreh die Runde und zeig die Kutte: Waffen-Willi, Baumarkt, Schrottplatz.', 130, 120, { stops: [P.waffen, P.baumarkt, P.schrott] }),
    m('mike', 'taschen', 'Schlangenleder', 'Die Snakes haben Kohle von uns. Umhauen, Taschen leeren, viermal.', 200, 180, { gang: 'ratten', n: 4 }),
    m('mike', 'fahrt', 'Chauffeur', 'Mein Bike ist kaputt. Fahr mich rüber ins Camp. Und kein Wort zu den anderen.', 110, 100, { at: P.camp }),
    m('mike', 'ueberfall', 'Krieg der Geier', 'Heute kassieren wir Los Reyes ab. Alle. Ich geh vorne, du auch.', 320, 300, { at: P.zahn, gang: 'zahn', foes: 6 }),
  ],
  rico: [
    m('rico', 'paket', 'Kein Blick ins Paket', 'Bring das zu Ralle. Wenn du reinguckst, muss ich so tun, als wär ich sauer.', 70, 70, { to: 'ralle' }),
    m('rico', 'bring', 'Sneaker-Geld', 'Ich brauch drei Tütchen Gras. Ist für einen Freund. Der Freund bin ich.', 80, 80, { item: 'tuete', n: 3 }),
    m('rico', 'auto', 'Red Creek Taxi', 'Die Jungs brauchen eine Karre fürs Wochenende. Besorg eine, egal welche.', 120, 110),
    m('rico', 'holen', 'Die rote Mütze', 'Meine Glücksmütze liegt am Puff. Frag nicht. Bitte frag nicht.', 90, 90, { at: P.puff, thing: 'Mütze' }),
    m('rico', 'ueberfall', 'Kronenraub', 'Los Reyes tun wieder auf wichtig. Wir holen ihnen die Krone vom Kopf.', 180, 170, { at: P.zahn, gang: 'zahn', foes: 4 }),
    m('rico', 'rennen', 'Sirenen', 'Die Bullen sind unterwegs zum Baumarkt und da liegt noch Zeug von mir. Neunzig Sekunden!', 160, 140, { at: P.baumarkt, secs: 100 }),
    m('rico', 'fahrt', 'Date mit Folgen', 'Fahr mich in die Stadt. Ich hab ein Date. Du wartest im Wagen.', 110, 100, { at: P.stadt }),
    m('rico', 'ueberfall', 'Boss-Sache', 'Die Vultures wollen unseren Hof. Zusammen machen wir sie platt.', 330, 300, { at: P.kartell, gang: 'geier', foes: 6 }),
  ],
  jule: [
    m('jule', 'bring', 'Futter für Fritzi', 'Meine Schlange heißt Fritzi und Fritzi isst Grillwurst. Frag den Tierarzt nicht.', 50, 70, { item: 'wurst', n: 3 }),
    m('jule', 'holen', 'Fritzi ist weg', 'Sie ist abgehauen, Richtung Schrottplatz. Bring sie heil zurück.', 110, 100, { at: P.schrott, thing: 'Schlange Fritzi' }),
    m('jule', 'tour', 'Flyer verteilen', 'Samstag ist Party bei den Snakes. Häng Flyer auf: Stadt, Park, Camp.', 120, 110, { stops: [P.stadt, P.park, P.camp] }),
    m('jule', 'taschen', 'Geiergeld', 'Die Vultures haben meine Anlage zertrümmert. Die zahlen. Aus der Hosentasche.', 180, 160, { gang: 'geier', n: 3 }),
    m('jule', 'fahrt', 'Nachtschicht', 'Fahr mich zum Waffen-Willi, ich brauch was gegen Einbrecher. Gegen meinen Ex.', 100, 100, { at: P.waffen }),
    m('jule', 'bring', 'Selbstgebranntes Buffet', 'Ohne Schnaps keine Party. Vier Flaschen, selbst gebrannt.', 160, 140, { item: 'schnaps', n: 4 }),
    m('jule', 'rennen', 'Anlage retten', 'Es fängt gleich an zu regnen und meine Boxen stehen am Camp. Renn!', 140, 120, { at: P.camp, secs: 100 }),
    m('jule', 'ueberfall', 'Schlangennest', 'Die Red Creek Boys wollen die Party crashen. Ich komm mit und hab gute Laune.', 320, 290, { at: P.ratten, gang: 'kartell', foes: 6 }),
  ],
  dario: [
    m('dario', 'bring', 'Respekt zeigen', 'Du kommst zu mir ohne Geschenk? Fünf Schachteln, äh, fünf Kippen. Dann reden wir.', 40, 70, { item: 'kippe', n: 5 }),
    m('dario', 'paket', 'Brief vom Don', 'Bring diesen Brief zu Opa Kalle. Er schuldet mir seit 1987 eine Bohrmaschine.', 80, 80, { to: 'kalle' }),
    m('dario', 'holen', 'Die Plastikkrone', 'Meine zweitbeste Krone liegt im Geier-Revier. Ein Don ohne Krone ist nur ein Mann in Gelb.', 150, 140, { at: P.geier, thing: 'Krone' }),
    m('dario', 'auto', 'Die Limousine', 'Ein Don geht nicht zu Fuß. Besorg mir eine Karre. Sie darf rosten, aber mit Würde.', 140, 120),
    m('dario', 'ueberfall', 'Exempel', 'Die Boys lachen über meine Krone. Heute lacht keiner.', 200, 180, { at: P.kartell, gang: 'kartell', foes: 5 }),
    m('dario', 'tour', 'Tribut einsammeln', 'Stadt, Puff, Obdachlosenviertel. Überall nickst du bedeutungsvoll.', 180, 150, { stops: [P.stadt, P.puff, P.slum] }),
    m('dario', 'fahrt', 'Der Don reist', 'Fahr mich zum Baumarkt. Ich kaufe Gartenzwerge. Große Gartenzwerge.', 130, 110, { at: P.baumarkt }),
    m('dario', 'ueberfall', 'Thronfolge', 'Die Snakes wollen meinen Thron, also meinen Liegestuhl. Verteidige ihn mit mir.', 350, 320, { at: P.zahn, gang: 'ratten', foes: 7 }),
  ],
};

// Wenn eine Reihe durch ist, gibt es immer wieder neue kleine Sachen
export function endless(by, n) {
  const spots = [P.schrott, P.baumarkt, P.waffen, P.stadt, P.slum, P.camp, P.puff], spot = i => spots[(n * 3 + i) % spots.length], lohn = 70 + (n % 8) * 10;
  const gangs = ['kartell', 'geier', 'ratten', 'zahn'].filter(g => g !== PALS[by]?.gang), gang = gangs[n % gangs.length];
  return [
    m(by, 'rennen', 'Eilauftrag', 'Da muss was abgeholt werden, und zwar gestern. Die Uhr läuft.', lohn + 30, 70, { at: spot(0), secs: 150 }),
    m(by, 'holen', 'Liegengelassen', 'Ich hab schon wieder was liegen lassen. Holst du es?', lohn, 60, { at: spot(1), thing: 'Kram' }),
    m(by, 'tour', 'Die übliche Runde', 'Dreimal anklopfen, dreimal nett gucken. Du kennst das.', lohn + 40, 80, { stops: [spot(0), spot(2), spot(4)] }),
    m(by, 'ueberfall', 'Alte Rechnung', 'Da ist noch eine Rechnung offen. Ich komm mit.', lohn + 90, 110, { at: SPOT[gang], gang, foes: 3 + n % 3 }),
    m(by, 'bring', 'Durst', 'Der Kühlschrank ist leer. Das ist ein Notfall.', lohn - 20, 40, { item: 'bier', n: 2 + n % 3 }),
  ][n % 5];
}
