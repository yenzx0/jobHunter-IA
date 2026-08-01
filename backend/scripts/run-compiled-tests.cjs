const { readdirSync } = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')

const distDirectory = path.join(__dirname, '..', 'dist')

function collectTests(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(directory, entry.name)
    if (entry.isDirectory()) return collectTests(fullPath)
    return entry.isFile() && entry.name.endsWith('.test.js') ? [fullPath] : []
  })
}

const tests = collectTests(distDirectory)
if (!tests.length) {
  console.error('Nenhum teste compilado foi encontrado em dist.')
  process.exit(1)
}

const result = spawnSync(
  process.execPath,
  ['--test', '--test-concurrency=1', ...tests],
  { stdio: 'inherit' },
)

process.exit(result.status ?? 1)
