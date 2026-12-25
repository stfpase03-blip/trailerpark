// Klamottenschrank und Friseur: jedes Teil ändert nur seine Felder im Aussehen, alles ist kombinierbar.
// q: 'b' gibt's nur in der miesen Gegend, 'f' nur in der guten, ohne q in beiden
const item = (n, p, c, look, q) => ({ n, p, c, look, q });
const top = (n, p, c, x, q) => item(n, p, c, { shirt: c, tank: false, sleeves: 'long', stripes: false, stain: false, pattern: null, print: null, tie: null, ...x }, q);
const vest = (n, p, v, q, patch = null) => item(n, p, v || '#cfcabb', { vest: v, patch }, q);
const legs = (n, p, pants, shorts, q, x = {}) => item(n, p, pants, { pants, shorts, legPattern: null, legStripe: null, ...x }, q);
const shoe = (n, p, c, q, boots = false) => item(n, p, c, { shoe: c, boots }, q);
const head = (n, p, hat, capColor, q) => item(n, p, capColor || '#cfcabb', { hat, capColor }, q);
const specs = (n, p, shades, glass, q) => item(n, p, shades ? glass : '#cfcabb', { shades, glass }, q);
const chain = (n, p, c, q) => item(n, p, c || '#cfcabb', { chain: c }, q);
const cut = (n, p, style, q) => item(n, p, '#5a3618', { style }, q);
const beard = (n, p, b, q) => item(n, p, '#5a3618', { beard: b }, q);
const dye = (n, p, c, q) => item(n, p, c, { hair: c }, q);
const S = { sleeves: 'short' }, T = { tank: true };

export const WARD = {
  top: { n: '👕 Oberteile', items: [
    top('Feinripp mit Fleck', 0, '#f2f0e6', { ...T, stain: true }), top('Feinripp frisch', 8, '#f4f4f4', T, 'b'), top('Feinripp schwarz', 12, '#22242a', T, 'b'),
    top('Ausgeleiertes Shirt', 5, '#9a9284', { ...S, stain: true }, 'b'), top('T-Shirt rot', 12, '#c4262f', S, 'b'), top('T-Shirt blau', 12, '#2f6fd8', S, 'b'), top('T-Shirt grün', 12, '#3f8a3a', S, 'b'), top('T-Shirt schwarz', 12, '#1c1d22', S), top('T-Shirt pink', 14, '#ee5fa8', S, 'b'),
    top('Band-Shirt', 20, '#1c1d22', { ...S, print: '#e8e4da' }, 'b'), top('Dosenbier-Shirt', 18, '#f2b01e', { ...S, print: '#c4262f' }, 'b'), top('Ringelshirt', 25, '#2a4a8a', { ...S, stripes: true }, 'b'),
    top('Tarnshirt', 30, '#5f6e3a', { ...S, pattern: 'camo' }, 'b'), top('Kapuzenpulli grau', 35, '#8a8f98', {}, 'b'), top('Kapuzenpulli schwarz', 40, '#1c1d22', {}), top('Trainingsjacke', 45, '#22242a', { stripes: true }, 'b'),
    top('Holzfällerhemd rot', 45, '#b8332a', { pattern: 'karo' }), top('Holzfällerhemd grün', 45, '#2f6a44', { pattern: 'karo' }),
    top('Jeanshemd', 60, '#5a7aa8', {}, 'f'), top('Surfershirt', 65, '#1fa8a0', { ...S, pattern: 'surf' }, 'f'), top('Sonntagshemd', 70, '#cfe0ea', {}, 'f'), top('Polohemd weiß', 80, '#f4f4f4', { ...S, print: '#2f6fd8' }, 'f'),
    top('Hemd mit Krawatte', 120, '#dfe8f2', { tie: '#b8232a' }, 'f'), top('Lederjacke', 180, '#2a1a12', {}, 'f'), top('Anzugjacke schwarz', 260, '#1c1d24', { tie: '#c4262f' }, 'f'), top('Anzugjacke grau', 260, '#5a5f6a', { tie: '#2a3a8a' }, 'f'), top('Goldhemd', 350, '#e0b21c', {}, 'f'),
  ] },
  vest: { n: '🦺 Westen', items: [
    vest('Ohne Weste', 0, null), vest('Warnweste', 15, '#e8d818', 'b'), vest('Braune Weste', 35, '#6a4428', 'b'), vest('Jeansweste', 45, '#3d5a80'), vest('Jagdweste', 70, '#4a5a2a', 'b'),
    vest('Lederweste', 90, '#17171c'), vest('Rockerkutte', 160, '#101014', 'b', '#d8a02a'), vest('Anzugweste', 140, '#2b2b33', 'f'), vest('Daunenweste', 120, '#a3372a', 'f'), vest('Schutzweste', 300, '#2b2f36', 'b'),
  ] },
  legs: { n: '👖 Hosen', items: [
    legs('Kurze Jeans', 0, '#3d5a80', true), legs('Lange Jeans', 25, '#3d5a80', false), legs('Schwarze Jeans', 35, '#1c1d22', false), legs('Boxershorts', 6, '#e4e8f0', true, 'b', { legPattern: 'karo' }),
    legs('Jogginghose grau', 15, '#8a8f98', false, 'b'), legs('Badeshorts', 15, '#e8522a', true, 'b'), legs('Cargo-Shorts', 25, '#8a7a52', true, 'b'), legs('Cargohose', 35, '#6a6a48', false, 'b'),
    legs('Tarnhose', 40, '#5f6e3a', false, 'b', { legPattern: 'camo' }), legs('Tarn-Shorts', 30, '#5f6e3a', true, 'b', { legPattern: 'camo' }), legs('Jogger mit Streifen', 35, '#1c1d22', false, 'b', { legStripe: '#f4f4f4' }), legs('Ballonhose lila', 35, '#7a3fb0', false, 'b', { legStripe: '#1f9a8a' }),
    legs('Helle Jeans', 55, '#7a9ac4', false, 'f'), legs('Chino beige', 70, '#b8a57a', false, 'f'), legs('Anzughose schwarz', 120, '#1c1d24', false, 'f'), legs('Anzughose grau', 120, '#5a5f6a', false, 'f'), legs('Weiße Hose', 90, '#f4f1ea', false, 'f'), legs('Lederhose', 150, '#6a4428', true, 'f'),
  ] },
  shoe: { n: '👟 Schuhe', items: [
    shoe('Badelatschen', 0, '#2e8b6d'), shoe('Ausgelatschte Treter', 6, '#7a6a5a', 'b'), shoe('Turnschuhe weiß', 30, '#f2f2f2'), shoe('Pinke Treter', 25, '#e86a8f', 'b'), shoe('Gummistiefel', 20, '#2f6a44', 'b', true),
    shoe('Turnschuhe rot', 40, '#c4262f'), shoe('Turnschuhe schwarz', 40, '#1c1d22'), shoe('Arbeitsstiefel', 55, '#8a5a2a', 'b', true), shoe('Springerstiefel', 80, '#111114', 'b', true),
    shoe('Halbschuhe braun', 75, '#5a3a2a', 'f'), shoe('Lackschuhe', 130, '#0e0e12', 'f'), shoe('Cowboystiefel', 160, '#6a3a1e', 'f', true), shoe('Goldsneaker', 280, '#e0b21c', 'f'),
  ] },
  head: { n: '🧢 Kopf', items: [
    head('Ohne Kopfbedeckung', 0, null, null), head('Cap rot', 15, 'cap', '#c4262f', 'b'), head('Cap blau', 15, 'cap', '#2f6fd8', 'b'), head('Cap schwarz', 20, 'cap', '#1c1d22'), head('Cap Tarn', 20, 'cap', '#5f6e3a', 'b'),
    head('Strickmütze grau', 15, 'beanie', '#8a8f98', 'b'), head('Strickmütze orange', 15, 'beanie', '#e8722a', 'b'), head('Bandana rot', 12, 'bandana', '#c4262f', 'b'), head('Bandana schwarz', 12, 'bandana', '#1c1d22', 'b'),
    head('Anglerhut', 25, 'hat', null, 'b'), head('Bauhelm', 30, 'helmet', '#f2c01e', 'b'), head('Bierhelm', 60, 'beerhat', '#d8442f', 'b'), head('Cowboyhut braun', 80, 'cowboy', '#7a4a24'),
    head('Cowboyhut schwarz', 110, 'cowboy', '#1c1d22', 'f'), head('Cowboyhut weiß', 140, 'cowboy', '#ece6d6', 'f'), head('Zylinder', 180, 'tophat', '#17171c', 'f'), head('Krone', 900, 'crown', '#f2c01e', 'f'),
  ] },
  specs: { n: '🕶️ Brillen', items: [
    specs('Keine Brille', 0, false, '#101014'), specs('Tankstellen-Brille', 10, true, '#101014', 'b'), specs('Rote Gläser', 20, true, '#b8232a', 'b'), specs('Blau verspiegelt', 30, true, '#2f7fd8', 'b'),
    specs('Designer-Sonnenbrille', 90, true, '#17120e', 'f'), specs('Fliegerbrille', 110, true, '#3a2a10', 'f'), specs('Goldbrille', 220, true, '#e0b21c', 'f'),
  ] },
  chain: { n: '📿 Ketten', items: [
    chain('Ohne Kette', 0, null), chain('Muschelkette', 10, '#f4ead6', 'b'), chain('Hundemarke', 25, '#8d9499', 'b'), chain('Silberkette', 90, '#d8dce4', 'f'), chain('Goldkette', 250, '#f2c01e', 'f'),
  ] },
};
export const BARBER = {
  cut: { n: '✂️ Frisuren', items: [
    cut('Vokuhila', 0, 'mullet'), cut('Glatze', 5, 'none'), cut('Kurz mit der Maschine', 8, 'buzz'), cut('Kurzhaar', 10, 'short'), cut('Zottelmähne', 6, 'messy', 'b'), cut('Haarkranz', 4, 'ring', 'b'),
    cut('Irokese', 20, 'mohawk', 'b'), cut('Lange Matte', 15, 'long', 'b'), cut('Afro', 30, 'afro', 'b'), cut('Seitenscheitel', 35, 'side', 'f'), cut('Zurückgegelt', 45, 'slick', 'f'),
    cut('Undercut', 55, 'under', 'f'), cut('Elvis-Tolle', 70, 'tolle', 'f'), cut('Dutt', 30, 'bun', 'f'), cut('Zopf', 35, 'ponytail', 'f'),
  ] },
  beard: { n: '🧔 Bärte', items: [
    beard('Glatt rasiert', 4, false), beard('Vollbart', 0, true), beard('Rauschebart', 12, 'wild', 'b'), beard('Hufeisenbart', 8, 'horse', 'b'), beard('Koteletten', 8, 'chops', 'b'),
    beard('Schnauzer', 12, 'mustache'), beard('Gepflegter Vollbart', 40, 'trim', 'f'), beard('Ziegenbart', 30, 'goatee', 'f'),
  ] },
  dye: { n: '🎨 Haarfarbe', items: [
    dye('Braun', 0, '#5a3618'), dye('Schwarz', 8, '#141414'), dye('Grau', 8, '#b8b8b8'), dye('Blond', 15, '#e0bc5a'), dye('Rot', 15, '#b4552d'),
    dye('Giftgrün', 15, '#4fd12f', 'b'), dye('Pink', 15, '#e24fa0', 'b'), dye('Blau', 15, '#2f7fd8', 'b'), dye('Platinblond', 60, '#f2e6b8', 'f'), dye('Kastanie', 40, '#7a2e1c', 'f'),
  ] },
};
export const SHOPS = {
  mode: { fine: ['👔', 'Herrenausstatter Müller', 'Feine Sachen für feine Leute.'], cheap: ['🧺', 'Schrottis Second Hand', 'Gebraucht, billig, riecht komisch.'] },
  barber: { fine: ['💈', 'Salon Schneider', 'Mit Termin und heißem Handtuch.'], cheap: ['✂️', 'Haare-Harry', '5-Euro-Schnitt, keine Beschwerden.'] },
};
export const sells = (i, fine) => !i.q || i.q === (fine ? 'f' : 'b');
// trägt man das Teil gerade?
export const wears = (look, item) => Object.entries(item.look).every(([k, v]) => (look[k] || null) === (v || null));
