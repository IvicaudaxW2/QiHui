// Wood: MattyCauldron, Chess Pieces (Freesound 765866, CC0 1.0).
// https://freesound.org/people/MattyCauldron/sounds/765866/ — edits in SOURCES.md.
// Only the check and exercise chimes are synthesized.
export const sampleRate = 32000
const lengths = { check: .46, correct: .57, retry: .32 }
export function synthesize(kind) {
  const pcm = new Float32Array(Math.ceil(sampleRate * lengths[kind]))
  function note(at, hz, volume, decay = .082) {
    const start = Math.round(at * sampleRate)
    const end = Math.min(pcm.length, start + Math.ceil(7 * decay * sampleRate))
    for (let i = start; i < end; i++) {
      const t = (i - start) / sampleRate
      const phase = 2 * Math.PI * hz * t
      const tone = Math.sin(phase) * Math.exp(-t / decay)
        + .22 * Math.sin(2 * phase) * Math.exp(-t * 1.8 / decay)
        + .12 * Math.sin(3.01 * phase) * Math.exp(-t * 2.1 / decay)
        + .08 * Math.sin(4.08 * phase) * Math.exp(-t * 3.6 / decay)
      pcm[i] += tone * volume * (1 - Math.exp(-t / .005)) * Math.min(1, (end - i - 1) / 160)
    }
  }
  switch (kind) {
    case 'check':
      note(.055, 740, .135, .055)
      note(.137, 988, .13, .065)
      break
    case 'correct':
      note(0, 523.25, .16)
      note(.09, 659.25, .15)
      note(.18, 880, .155, .1)
      break
    case 'retry':
      note(0, 392, .135, .048)
      note(.103, 329.63, .125, .049)
      break
    default:
      throw new Error('Unknown sound')
  }
  return pcm
}

export function landingKind(m) {
  return m.captured ? 'take' : /[kq]/.test(m.flags) ? 'castle' : 'move'
}

const key = 'qh.sound'
let ctx, enabled = true
const buffers = new Map()
const active = new Set()

// Decode in advance, before a move or even a user gesture. All files are local.
async function preload() {
  const decoder = new OfflineAudioContext(1, 1, sampleRate)
  await Promise.all(['move', 'take', 'castle', 'mate'].map(async kind => {
    const response = await fetch(new URL('./sounds/' + kind + '.wav', import.meta.url))
    if (!response.ok) throw Error('Missing local sound: ' + kind)
    buffers.set(kind, await decoder.decodeAudioData(await response.arrayBuffer()))
  }))
}

// Convert the target visual instant to the audio clock at the output device.
// Ignore stale timestamps after suspension. All durations here are in seconds.
export function startTime(clock, delay, now) {
  const time = clock.currentTime
  const stamp = clock.getOutputTimestamp?.()
  const age = stamp && (now - stamp.performanceTime) / 1000
  const lag = stamp && time - stamp.contextTime - age
  const estimate = stamp?.contextTime > 0 && Math.abs(age) < .25 && lag >= 0 && lag < .4
    ? lag
    : (clock.baseLatency || 0) + (clock.outputLatency || 0)
  return time + Math.max(0, delay - Math.min(.25, estimate))
}

function unlock() {
  if (!enabled || document.hidden) return
  try {
    ctx ??= new AudioContext({ latencyHint: 'interactive' })
    if (ctx.state === 'suspended') ctx.resume().catch(() => {})
  } catch {
    // The board must still work when audio output is unavailable.
  }
}
export function silence() {
  for (const source of active) source.stop()
  active.clear()
}
export function playSound(kind, delay = 0) {
  if (!enabled || ctx?.state !== 'running' || document.hidden) return
  if (!buffers.has(kind)) {
    if (!Object.hasOwn(lengths, kind)) return false
    const samples = synthesize(kind)
    const buffer = ctx.createBuffer(1, samples.length, sampleRate)
    buffer.copyToChannel(samples, 0)
    buffers.set(kind, buffer)
  }
  const source = ctx.createBufferSource()
  source.buffer = buffers.get(kind)
  source.connect(ctx.destination)
  source.onended = () => {
    source.disconnect()
    active.delete(source)
  }
  active.add(source)
  source.start(startTime(ctx, delay, performance.now()))
  return true
}
export function setupSound(button, tr, preference = fn=>fn()) {
  preload().catch(e => console.warn('Board audio unavailable', e))
  const update = () => {
    enabled = localStorage.getItem(key) !== 'off'
    button.setAttribute('aria-pressed', String(enabled))
    button.setAttribute('aria-label', tr('棋局音效', 'Chess sounds'))
    button.title = enabled ? tr('关闭音效', 'Mute sounds') : tr('开启音效', 'Enable sounds')
    if (!enabled) silence()
  }
  update()
  button.onclick = () => {
    preference(()=>localStorage.setItem(key, enabled ? 'off' : 'on'))
    update()
    if (enabled) unlock()
  }
  window.addEventListener('storage', (e) => {
    if (e.key === key || e.key === null) update()
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) silence()
  })
  // Chrome requires a user gesture before an asynchronous landing can be heard.
  for (const event of ['click', 'keydown']) document.addEventListener(event, unlock, true)
}
