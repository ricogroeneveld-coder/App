// `from` is the player count at which the automatic line-up adds the role.
export const ROLES = {
  weerwolf: { naam: 'Weerwolf', kamp: 'wolven', kort: 'Verslind elke nacht een dorpeling.', uitleg: 'Elke nacht kies je samen met de andere wolven een slachtoffer. Overdag doe je alsof je van niets weet.' },
  burger: { naam: 'Burger', kamp: 'dorp', kort: 'Geen kracht, wel een stem.', uitleg: 'Je hebt geen bijzondere kracht. Luister, overleg en stem de wolven het dorp uit.' },
  ziener: { naam: 'Ziener', kamp: 'dorp', from: 5, kort: 'Bekijkt elke nacht één rol.', uitleg: 'Elke nacht zie je van één speler de ware rol. Help het dorp, zonder jezelf te verraden.' },
  heks: { naam: 'Heks', kamp: 'dorp', from: 6, kort: 'Eén keer redden, één keer vergiftigen.', uitleg: 'Je hebt twee drankjes, elk voor één keer: één redt het slachtoffer van de wolven, één doodt een speler naar keuze.' },
  jager: { naam: 'Jager', kamp: 'dorp', from: 7, kort: 'Schiet nog één keer bij de dood.', uitleg: 'Als je doodgaat, schiet je nog één speler neer.' },
  cupido: { naam: 'Cupido', kamp: 'dorp', from: 8, kort: 'Maakt twee spelers verliefd.', uitleg: 'In de eerste nacht maak je twee spelers verliefd. Sterft de één, dan sterft de ander ook. Een wolf en een dorpeling die verliefd zijn, winnen alleen samen.' },
  beschermer: { naam: 'Beschermer', kamp: 'dorp', from: 9, kort: 'Bewaakt elke nacht één huis.', uitleg: 'Elke nacht bescherm je één speler tegen de wolven. Jezelf mag ook, maar nooit twee nachten achter elkaar dezelfde.' },
  meisje: { naam: 'Meisje', kamp: 'dorp', from: 10, kort: 'Kan naar de wolven gluren.', uitleg: 'Als de wolven wakker zijn, mag je gluren: je ziet drie namen, waarvan er één een wolf is. Maar soms horen de wolven je. Dan zien zij ook drie namen, met jou erbij.' },
  oudste: { naam: 'Dorpsoudste', kamp: 'dorp', from: 11, kort: 'Overleeft de eerste wolvenaanval.', uitleg: 'De eerste aanval van de wolven overleef je. Doodt het dorp, de heks of de jager jou, dan verliest iedereen in het dorp zijn bijzondere kracht.' },
  gek: { naam: 'Dorpsgek', kamp: 'dorp', from: 12, kort: 'Wordt niet opgehangen.', uitleg: 'Stemt het dorp jou weg, dan blijf je de eerste keer leven. Je mag daarna alleen niet meer stemmen.' },
}

export const SPECIALS = Object.keys(ROLES).filter((r) => ROLES[r].from)
export const MIN_PLAYERS = 5
export const MAX_PLAYERS = 20

export const autoWolves = (n) => (n >= 18 ? 4 : n >= 12 ? 3 : n >= 7 ? 2 : 1)

export function autoRoles(n) {
  const out = { weerwolf: autoWolves(n) }
  for (const r of SPECIALS) out[r] = n >= ROLES[r].from ? 1 : 0
  return out
}

/** Why this line-up can't start with n players, or null when it can. */
export function lineupProblem(roles, n) {
  if (n < MIN_PLAYERS) return `Nog ${MIN_PLAYERS - n} ${MIN_PLAYERS - n === 1 ? 'speler' : 'spelers'} nodig`
  const total = Object.values(roles).reduce((a, b) => a + b, 0)
  if (!roles.weerwolf) return 'Er moet minstens één weerwolf zijn'
  if (total > n) return `Je hebt ${total} rollen voor ${n} spelers`
  if (roles.weerwolf * 2 >= n) return 'Te veel weerwolven voor deze groep'
  return null
}
