import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'

const root = new URL('../', import.meta.url)
const vendor = new URL('extension/vendor/', root)

// Keep the npm inputs and the two notices in licenses/ pinned byte for byte.
// See SOURCES.md and extension/CREDITS.txt for the original sources and terms.
const files = [
  [
    'node_modules/chess.js/dist/esm/chess.js',
    'rules.mjs',
    '76c7c34f0e2e9ab076521a5d6fe786a9cce537bb1b6f29d32a9c9970b5b232d2',
  ],
  [
    'node_modules/chess.js/LICENSE',
    'chess-LICENSE.txt',
    '0b3a3c2b4432a26bb18f9d06f5bba4de015bcc980306b7db28b06025495e2186',
  ],
  [
    'node_modules/stockfish/bin/stockfish-19-lite-single.js',
    'stockfish-19-lite-single.js',
    '2ecba87750dc4dbd47085c1975610980f0cedba87ebab2e47a91f43ba5c3404c',
  ],
  [
    'node_modules/stockfish/bin/stockfish-19-lite-single.wasm',
    'stockfish-19-lite-single.wasm',
    'ee4f115bdb2d32cadf96cada104a05b5ec257d7ad6f57582190b49bc71f096de',
  ],
  [
    'node_modules/stockfish/Copying.txt',
    'stockfish-GPL.txt',
    '0b383d5a63da644f628d99c33976ea6487ed89aaa59f0b3257992deac1171e6b',
  ],
  [
    'licenses/stockfish-AUTHORS.txt',
    'stockfish-AUTHORS.txt',
    'f81e7d74c350626766382ec67fa262c38cda00cb8b501790f95cdebb526006c1',
  ],
  [
    'licenses/stockfish-MIT.txt',
    'stockfish-MIT.txt',
    'fdde30318bcb211dd75840308942e7cad2c50d9111648e1dae5a9cb69debf745',
  ],
]

// Verify the entire set before writing. Copy exactly the bytes that passed.
const verified = files.map(([source, target, expected]) => {
  const contents = readFileSync(new URL(source, root))
  const hash = createHash('sha256').update(contents).digest('hex')
  if (hash !== expected) throw new Error('Unexpected file contents in ' + source)
  return [new URL(target, vendor), contents]
})
mkdirSync(vendor, { recursive: true })
for (const [target, contents] of verified) writeFileSync(target, contents)
console.log('QiHui is ready. Load the extension/ directory in Chrome.')
