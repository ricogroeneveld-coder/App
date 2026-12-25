// Everything between a phone and the TV is encrypted for just those two.
// All devices share one broadcast channel, so without this anybody with the
// room code could read who the wolves are.
import nacl from 'tweetnacl'

const enc = new TextEncoder()
const dec = new TextDecoder()

export function toB64(bytes) {
  let s = ''
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i])
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
export function fromB64(text) {
  const s = atob(text.replace(/-/g, '+').replace(/_/g, '/'))
  const out = new Uint8Array(s.length)
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i)
  return out
}

export function newKeys() {
  const k = nacl.box.keyPair()
  return { pub: toB64(k.publicKey), sec: toB64(k.secretKey) }
}

/** Short, stable player id derived from a phone's public key. */
export const idOf = (pub) => pub.slice(0, 12)

const PAD = 1024 // equal-looking sizes, so length doesn't hint at a role

export function channelWith(theirPub, mySec) {
  const key = nacl.box.before(fromB64(theirPub), fromB64(mySec))
  return {
    seal(value) {
      const text = enc.encode(JSON.stringify(value))
      const data = new Uint8Array(Math.ceil((text.length + 1) / PAD) * PAD).fill(32)
      data.set(text)
      const nonce = nacl.randomBytes(24)
      return `${toB64(nonce)}.${toB64(nacl.box.after(data, nonce, key))}`
    },
    /** Returns null for anything that wasn't sealed by the other side. */
    open(sealed) {
      try {
        const [n, b] = sealed.split('.')
        const data = nacl.box.open.after(fromB64(b), fromB64(n), key)
        return data && JSON.parse(dec.decode(data))
      } catch {
        return null
      }
    },
  }
}
