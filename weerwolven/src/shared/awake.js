// Keep the screen on. Plain http (home Wi-Fi) has no wake lock, so there a
// tiny silent video does the job. Must first be called from a tap.
let wanted = false
let video

async function lock() {
  if (!wanted || document.visibilityState !== 'visible') return
  if (navigator.wakeLock) {
    try { await navigator.wakeLock.request('screen'); return } catch { /* fall through */ }
  }
  try {
    if (!video) { const { default: NoSleep } = await import('nosleep.js'); video = new NoSleep() }
    await video.enable()
  } catch { /* the phone may dim; the game still works */ }
}

export function keepAwake() {
  if (!wanted) document.addEventListener('visibilitychange', lock)
  wanted = true
  lock()
}
