// @vitest-environment node
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * DEV-1069: `GET /api/protected` era uma rota de exemplo do setup de
 * autenticação que lia o cookie `access_token` do cidadão e o repassava, como
 * `Authorization: Bearer`, a `jsonplaceholder.typicode.com` (um serviço de
 * terceiros). Nada no app usava a rota e ela nunca validava o token. A rota foi
 * removida; este teste impede que ela (ou qualquer outra chamada a um host de
 * exemplo de terceiros) volte.
 */

const SRC_DIR = path.resolve(__dirname, '..')
const API_PROTECTED_DIR = path.join(SRC_DIR, 'app', 'api', 'protected')
const THIS_FILE = path.basename(__filename)
const SOURCE_EXTENSIONS = new Set([
  '.ts',
  '.tsx',
  '.js',
  '.jsx',
  '.mjs',
  '.cjs',
])

function collectSourceFiles(dir: string): string[] {
  const files: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      files.push(...collectSourceFiles(fullPath))
    } else if (SOURCE_EXTENSIONS.has(path.extname(entry.name))) {
      files.push(fullPath)
    }
  }
  return files
}

describe('rota de exemplo /api/protected (DEV-1069)', () => {
  it('não existe mais um route handler em src/app/api/protected', () => {
    expect(existsSync(API_PROTECTED_DIR)).toBe(false)
  })

  it('nenhum arquivo de src referencia jsonplaceholder (host de terceiros)', () => {
    const offenders = collectSourceFiles(SRC_DIR)
      .filter(file => path.basename(file) !== THIS_FILE)
      .filter(file => /jsonplaceholder/i.test(readFileSync(file, 'utf8')))
      .map(file => path.relative(SRC_DIR, file))

    expect(offenders).toEqual([])
  })
})
