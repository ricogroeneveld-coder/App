// Every sentence the narrator can say. Keys map to one or more variants; the
// engine picks a variant and refers to it as "key.index", which is also the
// name of the pre-rendered audio file (public/stem/key.index.mp3).
//
// Changed or added a sentence? Re-render the audio with scripts/stem.py.
// Player names are never part of a sentence: they are separate "naam:<id>"
// lines so that every sentence can be recorded up front.

export const LINES = {
  welkom: ['Welkom in het dorp. Pak je telefoon, scan de code op het scherm, en kies een huis.'],
  begin: [
    'Het dorp is compleet. Op je telefoon ligt nu een tegel. Bekijk in het geheim wie je bent, en laat niets merken.',
    'De poorten gaan dicht. Bekijk nu op je telefoon wie je bent. Houd je scherm goed verborgen.',
  ],

  uitlegDorp: ['Welkom in het dorp. Er wonen hier weerwolven. Overdag zien ze eruit als gewone burgers. Elke nacht doden ze iemand.'],
  uitlegNacht: ['In de nacht sluit iedereen de ogen. Ik roep de rollen één voor één wakker. Zij kiezen in stilte, op hun telefoon.'],
  uitlegDag: ['Overdag zoeken jullie samen de wolven. Praat, beschuldig, en lieg als het moet. Daarna stemt het dorp wie er wordt opgehangen.'],
  uitlegWinst: ['Zijn alle wolven dood, dan wint het dorp. Zijn er evenveel wolven als dorpelingen, dan winnen de wolven. Veel geluk.'],

  slaap: [
    'De nacht valt over het dorp. Leg je telefoon voor je neer, en sluit je ogen.',
    'De lampen gaan uit, één voor één. Iedereen gaat slapen. Sluit je ogen.',
    'Het wordt donker. De luiken gaan dicht. Doe je ogen dicht, en houd ze dicht.',
    'Weer een nacht. Weer dat gevoel dat er iets buiten loopt. Sluit je ogen.',
    'De molen staat stil. Zelfs de honden zijn vannacht stil. Sluit je ogen.',
    'Trek de dekens over je hoofd, en hoop dat ze jouw deur voorbijlopen. Sluit je ogen.',
  ],
  uitleg: ['Luister goed. Open je ogen alleen als ik jouw rol noem. Dan pak je je telefoon, en maak je in stilte je keuze.'],

  'wakker.cupido': ['Cupido. Word wakker. Kies twee spelers die verliefd worden, tot de dood hen scheidt.'],
  'slaap.cupido': ['Dat was het, Cupido. Ga weer slapen.'],
  geliefden: ['Iedereen mag nu heel even op de eigen telefoon kijken. Alleen daar. Zie je een hart? Dan ben je verliefd. Tik op het scherm als je het gezien hebt.'],
  geliefdenSlaap: ['Sluit allemaal je ogen weer. Ook jullie, geliefden.'],

  'wakker.beschermer': [
    'Beschermer, word wakker. Bij wie houd je vannacht de wacht?',
    'Beschermer, open je ogen. Welk huis bewaak je vannacht?',
  ],
  'slaap.beschermer': ['Beschermer, ga op je post staan, en sluit je ogen.'],

  'wakker.ziener': [
    'Ziener, word wakker. Van wie wil je weten wie het werkelijk is?',
    'Ziener, open je ogen. In wiens hart wil je kijken?',
  ],
  'slaap.ziener': [
    'Ziener, dat is genoeg voor vannacht. Ga weer slapen.',
    'Ziener, sluit je ogen, en bewaar je geheim.',
  ],

  'wakker.weerwolf': [
    'Weerwolven, word wakker. Kijk elkaar aan, en kies samen een slachtoffer.',
    'Weerwolven, jullie hebben honger. Open je ogen, en kies wie de ochtend niet haalt.',
    'Weerwolven, word wakker. Wie is het vannacht?',
    'Weerwolven, de maan staat hoog. Open je ogen, en kies samen je prooi.',
  ],
  gluur: ['En meisje, als je durft: gluur door je luik, op je telefoon.'],
  'slaap.weerwolf': [
    'Weerwolven, maak je poten schoon, en ga weer slapen.',
    'Weerwolven, jullie hebben gekozen. Sluit je ogen.',
  ],

  'wakker.heks': [
    'Heks, word wakker. Op je telefoon zie je wie er is aangevallen. Gebruik je een drankje?',
    'Heks, open je ogen. Wil je iemand redden, iemand vergiftigen, of niets doen?',
  ],
  'slaap.heks': [
    'Heks, zet je flesjes terug, en ga weer slapen.',
    'Heks, doof het vuur onder je ketel, en ga weer slapen.',
  ],

  ochtend: [
    'De haan kraait. Het is ochtend. Iedereen mag de ogen openen.',
    'De zon komt op boven de molen. Open allemaal je ogen.',
    'Het wordt licht. Het dorp ontwaakt.',
    'De mist trekt op boven het water. Iedereen mag de ogen openen.',
    'De klok van de kerk slaat zeven keer. Open allemaal je ogen.',
  ],
  niemand: [
    'Er is vannacht niemand gestorven. Dat is goed nieuws. Of verdacht nieuws.',
    'Alle deuren gaan open. Iedereen leeft nog. Voor zolang het duurt.',
    'Het bleef stil vannacht. Alle luiken gaan open, en iedereen leeft nog.',
  ],
  slachtoffer: [
    'Maar één deur blijft dicht. Vannacht is gestorven:',
    'Niet iedereen heeft de nacht overleefd. Vannacht verloren we:',
    'Bij één huis brandt geen licht meer. Daar woonde:',
    'Iemand klopt op een deur, maar er komt geen antwoord. Vannacht verloren we:',
  ],
  slachtoffers: ['Het was een zware nacht. Er blijft meer dan één deur dicht. Vannacht is gestorven:'],
  enOok: ['En ook:'],
  verstoten: [
    'Het dorp heeft beslist. Opgehangen wordt:',
    'Er is geen genade vandaag. Opgehangen wordt:',
  ],
  schot: ['Er klinkt een schot. Geraakt is:'],
  liefdesverdriet: ['En er breekt een hart. Van liefdesverdriet sterft ook:'],
  vertrokken: ['Eén huis staat leeg. Het dorp verlaten heeft:'],

  'was.burger': ['Het was een gewone burger.'],
  'was.weerwolf': ['Het was een weerwolf!'],
  'was.ziener': ['Het was de ziener.'],
  'was.heks': ['Het was de heks.'],
  'was.jager': ['Het was de jager.'],
  'was.cupido': ['Het was Cupido.'],
  'was.meisje': ['Het was het meisje.'],
  'was.beschermer': ['Het was de beschermer.'],
  'was.oudste': ['Het was de dorpsoudste.'],
  'was.gek': ['Het was de gek van het dorp.'],

  krachtKwijt: ['Wie de dorpsoudste doodt, wordt gestraft. Alle dorpelingen verliezen hun bijzondere krachten.'],
  gekOverleeft: ['Wacht. Het is de dorpsgek! Zo iemand hang je niet op. De dorpsgek blijft leven, maar mag nooit meer stemmen.'],
  jager: ['De jager grijpt met de laatste adem naar het geweer. Jager, op wie schiet je?'],
  jagerMis: ['Het blijft stil. Er valt geen schot.'],
  opvolger: ['De burgemeester is dood. Burgemeester, wijs op je telefoon je opvolger aan.'],
  nieuweBurgemeester: ['De nieuwe burgemeester is:'],

  verkiezing: ['Dit dorp heeft een burgemeester nodig. Zijn of haar stem telt dubbel. Kies op je telefoon wie je vertrouwt.'],
  overleg: [
    'Wie van jullie is een wolf? Overleg met elkaar. De klok loopt.',
    'Iemand hier liegt. Zoek uit wie. Jullie tijd gaat nu in.',
    'Kijk elkaar goed aan. Wie sliep er vannacht niet? Bespreek het samen.',
    'Er loopt een wolf rond in dit gezelschap. Wie durft er te beschuldigen?',
    'Let op wie er te veel praat. En let op wie er zwijgt. Jullie tijd gaat nu in.',
    'Eén van jullie heeft vannacht gelogen, en doet dat nu weer. Zoek uit wie.',
  ],
  laatsteDag: ['Er zijn er nog maar een paar over. Vandaag kan alles beslissen. Overleg goed.'],
  halveMinuut: ['Nog dertig seconden.'],
  stem: [
    'Genoeg gepraat. Pak je telefoon, en stem. Wie moet er hangen?',
    'Het is tijd om te stemmen. Wijs op je telefoon de verdachte aan.',
    'De tijd is om. Kies zorgvuldig, want er is geen weg terug. Stem nu op je telefoon.',
    'Kijk nog één keer rond. En stem dan, op je telefoon.',
  ],
  uitslag: [
    'De stemmen zijn geteld.',
    'Dit is wat het dorp heeft gekozen.',
  ],
  gelijk: ['Het is gelijk. Er komt een tweede stemming, alleen tussen deze spelers.'],
  gelijkBurgemeester: ['Het is gelijk. Burgemeester, jij beslist wie er hangt.'],
  geenVonnis: [
    'Het dorp komt er niet uit. Vandaag hangt er niemand.',
    'Geen besluit, en dus geen vonnis. De wolven lachen in hun vuistje.',
  ],

  'wint.dorp': [
    'De laatste wolf is dood. Het dorp kan eindelijk rustig slapen. De burgers winnen!',
    'Het dorp heeft de wolven verslagen. Vanavond brandt er weer licht achter elk raam. De burgers winnen!',
  ],
  'wint.wolven': [
    'Er is niemand meer die de wolven kan tegenhouden. Vannacht huilen ze naar de maan. De weerwolven winnen!',
    'Eén voor één gingen de lichten uit. Nu is het dorp van de wolven. De weerwolven winnen!',
  ],
  'wint.geliefden': ['Het dorp is leeg. Alleen twee geliefden lopen hand in hand de poort uit. De liefde wint!'],
  'wint.niemand': ['De wind waait door lege straten. Er is niemand meer over. Niemand wint.'],
}

/** Text of a line reference such as "slaap.2" or "wakker.heks.0". */
export function lineText(ref) {
  const dot = ref.lastIndexOf('.')
  const variants = LINES[ref.slice(0, dot)]
  return variants ? variants[Number(ref.slice(dot + 1))] || '' : ''
}
