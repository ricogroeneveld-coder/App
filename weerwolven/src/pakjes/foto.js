// Portraits and names of the family that plays. They live in ./foto, which is
// left out of the public repository; without them the game shows no portraits.
//   foto/<name>.jpg   a square portrait      foto/namen.json   the seating order
import { nameSlug } from '../shared/names.js'

const FOTO = import.meta.glob('./foto/*.jpg', { eager: true, query: '?url', import: 'default' })
const NAMEN = import.meta.glob('./foto/namen.json', { eager: true, import: 'default' })

/** The portrait that goes with a name, if there is one. */
export const fotoVan = (naam) => FOTO[`./foto/${nameSlug(naam || '')}.jpg`] || null
export const GEZIN = NAMEN['./foto/namen.json']
