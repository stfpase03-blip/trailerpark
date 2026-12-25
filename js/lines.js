// Alles, was Leute sagen: gesprochen auf Englisch (enText), Untertitel auf Deutsch (deSubtitle).
// Die Tondatei heißt sounds/voice/<Sprecher>/<key(enText)>.mp3; erzeugen mit tools/voices.py oder tools/voices_eleven.py.
const d = (enText, deSubtitle) => ({ enText, deSubtitle });
export const L = {
  chat: [d('Man, got a smoke?', 'Ey, haste mal ne Kippe?'), d('My ex still owes me twenty bucks!', 'Meine Ex-Flamme schuldet mir noch zwanzig Mäuse!'), d('Who the hell drank my beer?!', 'Welcher Depp hat mein Bier gesoffen?!'), d('Cookout tonight. Bring your own meat.', 'Heut Abend wird gegrillt. Fleisch bringste selber mit.'), d('That ain\'t trash. That\'s decoration.', 'Das is kein Müll. Das is Deko.'), d('That gnome\'s lookin\' at me funny.', 'Der Zwerg guckt mich so komisch an.'), d('Just lookin\' for cans, man.', 'Ich such nur Pfand, Alter.'), d('My roof leaks like a sumbitch.', 'Mein Dach is undicht wie Sau.'), d('Last night got wild. Don\'t ask.', 'Gestern is eskaliert. Frag nicht.'), d('Sweatpants are formal wear, baby.', 'Jogginghose is Abendgarderobe, Schätzchen.'), d('My truck almost runs.', 'Meine Karre fährt fast.'), d('Hell yeah, it\'s beer o\'clock.', 'Geil, es is Bier-Uhr.')],
  angry: [d('The hell you lookin\' at?!', 'Was glotzt du so blöd?!'), d('Get over here, punk!', 'Komm her, du Lappen!'), d('Now you done it!', 'Jetzt haste verschissen!'), d('Them\'s my good sweatpants!', 'Das war meine gute Jogginghose!'), d('Not my good ear, man!', 'Nich mein gutes Ohr, Mann!'), d('You kicked my damn gnome!', 'Du hast meinen verdammten Zwerg umgetreten!'), d('I\'m gonna whoop your ass!', 'Ich versohl dir den Arsch!')],
  scared: [d('Help! This fool\'s crazy!', 'Hilfe! Der Typ is irre!'), d('Not the face, man!', 'Nich ins Gesicht, Alter!'), d('I\'m callin\' my mama!', 'Ich ruf meine Mama an!')],
  wake: [d('Ow, man. What the hell happened?', 'Aua, Alter. Was zur Hölle war das?')],
  owner: [d('Get off my lawn!', 'Runter von meinem Rasen!'), d('You ain\'t knockin\'? Get out!', 'Nich mal geklopft? Raus hier!'), d('Scram, right now!', 'Zieh Leine, aber sofort!')],
  thief: [d('Hands off my stuff!', 'Pfoten weg von meinem Zeug!'), d('Thief! It\'s on now!', 'Dieb! Jetzt knallt\'s!'), d('I\'ll break your damn fingers!', 'Ich brech dir die verdammten Finger!')],
  call: [d('I\'m callin\' the cops!', 'Ich ruf die Bullen!')],
  hug: [d('Aw, c\'mere, big fella. Hug it out!', 'Ach, komm her, Dicker. Lass dich drücken!')],
  kippe: [d('A smoke? Hell yeah! Here\'s two bucks.', 'Ne Kippe? Geil! Hier, zwei Mäuse.')],
  gift: [d('Here\'s a beer. Don\'t ask.', 'Hier, ein Bier. Frag nich.')],
  dealer: [d('All organic, man. Kinda.', 'Alles bio, Alter. So halb.'), d('You ain\'t never seen me.', 'Du hast mich nie gesehen.'), d('Best stuff in the whole park!', 'Bestes Zeug im ganzen Park!')],
  cop: [d('Hold it right there! Disturbin\' the peace!', 'Keine Bewegung! Ruhestörung!'), d('Freeze! Police!', 'Stehenbleiben! Polizei!')],
  search: [d('I\'ll be takin\' that.', 'Das nehm ich mal mit.'), d('You\'re clean. Lucky you.', 'Sauber. Schwein gehabt.')],
  job: [d('I\'m dyin\' of thirst, man! Bring me two beers.', 'Ich verdurste, Mann! Bring mir zwei Bier.'), d('My grill\'s busted. Get me a hot dog.', 'Mein Grill is im Arsch. Besorg mir ne Grillwurst.'), d('Take this package to my buddy. No peekin\'.', 'Bring das Päckchen zu meinem Kumpel. Nich reinglotzen.'), d('Some fool owes me money. Knock him out.', 'So\'n Vogel schuldet mir Kohle. Hau ihn um.'), d('Somebody swiped my golden gnome! Go get him.', 'Einer hat meinen goldenen Zwerg geklaut! Hol ihn zurück.'), d('Get me five empty bottles. My back\'s shot.', 'Hol mir fünf Pfandflaschen. Ich hab Rücken.')],
  jobdone: [d('Hell yeah, you\'re the best!', 'Geil, du bist der Beste!'), d('Now that\'s a real man of honor!', 'Ehrenmann!')],
  jobwait: [d('So? Where\'s my stuff?', 'Und? Wo is mein Zeug?'), d('Job first. Talk later.', 'Erst der Job, dann quatschen.')],
  mugger: [d('Cough up the cash!', 'Rück die Kohle raus!'), d('Empty them pockets, quick!', 'Taschen leer, aber zackig!'), d('Nice wallet. I\'ll take it.', 'Schicke Geldbörse. Meine jetzt.')],
  muggerwin: [d('Thanks for the donation, sucker!', 'Danke für die Spende, du Opfer!')],
  homeless: [d('Spare a buck, man?', 'Haste mal nen Euro?'), d('My tent\'s leakin\'.', 'Mein Zelt is undicht.'), d('Had me a yacht once. I think.', 'Ich hatt mal ne Yacht. Glaub ich.'), d('That\'s my mattress!', 'Das is meine Matratze!'), d('Them pigeons talk to me.', 'Die Tauben quatschen mit mir.'), d('One sip for an old buddy?', 'Ein Schluck für nen alten Kumpel?')],
  snob: [d('Howdy. Fine weather today.', 'Tach. Schönes Wetter heute.'), d('Please stay off the grass.', 'Bitte nich auf den Rasen.'), d('We got a neighborhood watch here.', 'Wir haben hier ne Nachbarschaftswache.'), d('Are you lost, sir?', 'Haben Sie sich verlaufen?'), d('Gotta trim my hedges.', 'Muss noch die Hecke schneiden.')],
  snobhit: [d('Outrageous! I\'m calling the police!', 'Unerhört! Ich rufe die Polizei!')],
  shop: [d('Welcome. Don\'t touch nothin\'.', 'Willkommen. Nix anfassen.')],
  fence: [d('I don\'t ask where it\'s from.', 'Ich frag nich, woher das is.'), d('Show me what you got.', 'Zeig mal, was du hast.'), d('Junk is my gold, baby.', 'Schrott is mein Gold, Baby.')],
  gangchat: [d('This here\'s our turf.', 'Das is unser Revier.'), d('Keep your eyes open, boys.', 'Augen auf, Jungs.'), d('Boss pays real good.', 'Der Boss zahlt richtig gut.'), d('Let them other fools come.', 'Sollen die anderen Pfeifen nur kommen.')],
  gangwarn: [d('Wrong side of town, boy!', 'Falsches Viertel, Freundchen!'), d('Get the hell off our turf!', 'Verpiss dich aus unserm Revier!'), d('You want beef? You got it!', 'Du willst Beef? Kriegste!')],
  boss: [d('You wanna ride with us?', 'Willste bei uns mitmischen?'), d('Sell the goods. Bring me my money.', 'Vertick die Ware. Bring mir meine Kohle.'), d('Welcome to the family.', 'Willkommen in der Familie.'), d('Pay up first. Then we talk.', 'Erst blechen, dann reden wir.')],
  caught: [d('That\'s for sellin\', you rat!', 'Das is Verkaufsware, du Ratte!'), d('You smokin\' my profit?!', 'Rauchst du grad meinen Gewinn?!')],
  buy: [d('Gimme that. Keep it quiet.', 'Gib her. Aber psst.'), d('Hell yeah, finally the good stuff.', 'Geil, endlich was Gescheites.'), d('Here\'s your cash, man.', 'Hier is deine Kohle.')],
  nobuy: [d('Get that junk outta my face.', 'Geh mir weg mit dem Dreck.'), d('Do I look like that to you?', 'Seh ich so aus, oder was?')],
  alarm: [d('Hey! That\'s my damn truck!', 'Ey! Das is meine verdammte Karre!')],
  ahh: [d('Aaah, that hits the spot.', 'Aaah. Das zischt.'), d('Whoo, damn!', 'Puh, Alter!')],
  ouch: [d('Ow!', 'Aua!'), d('Oof!', 'Uff!'), d('Hey, man!', 'Ey, Alter!'), d('Son of a gun!', 'Du Arsch!')],
};
// Gleiche Rechnung wie in den Python-Skripten
export function key(text) { let h = 2166136261; for (const c of text) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0; return h.toString(16).padStart(8, '0'); }
