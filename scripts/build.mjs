import { copyFileSync, mkdirSync, readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))

// Sources and licenses are documented in SOURCES.md. Use only pinned npm files.
const files = [
  [
    'chess.js/dist/esm/chess.js',
    'rules.mjs',
    '76c7c34f0e2e9ab076521a5d6fe786a9cce537bb1b6f29d32a9c9970b5b232d2',
  ],
  [
    'chess.js/LICENSE',
    'chess-LICENSE.txt',
    '0b3a3c2b4432a26bb18f9d06f5bba4de015bcc980306b7db28b06025495e2186',
  ],
  [
    'stockfish/bin/stockfish-19-lite-single.js',
    'stockfish-19-lite-single.js',
    '2ecba87750dc4dbd47085c1975610980f0cedba87ebab2e47a91f43ba5c3404c',
  ],
  [
    'stockfish/bin/stockfish-19-lite-single.wasm',
    'stockfish-19-lite-single.wasm',
    'ee4f115bdb2d32cadf96cada104a05b5ec257d7ad6f57582190b49bc71f096de',
  ],
  [
    'stockfish/Copying.txt',
    'stockfish-GPL.txt',
    '0b383d5a63da644f628d99c33976ea6487ed89aaa59f0b3257992deac1171e6b',
  ],
]
for (const [source, , expected] of files) {
  const hash = createHash('sha256')
    .update(readFileSync('node_modules/' + source))
    .digest('hex')
  if (hash !== expected) throw new Error('Unexpected dependency contents in ' + source)
}
mkdirSync('extension/vendor', { recursive: true })
for (const [source, target] of files) copyFileSync('node_modules/' + source, 'extension/vendor/' + target)
console.log('QiHui is ready. Load the extension/ directory in Chrome.')
