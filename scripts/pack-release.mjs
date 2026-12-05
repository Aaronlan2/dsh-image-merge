#!/usr/bin/env node
/**
 * Pack the release artifact.
 *
 * The market offers `releases/latest/download/dsh-image-merge.tgz`, and
 * `latest/download/` resolves the `latest` tag at request time while taking the
 * filename literally. A filename that carries the version therefore works until
 * the next release and then 404s, so the published asset must keep the
 * version-free name this script produces.
 *
 * Writes the archive into the output directory together with SHA256SUMS.
 *
 * Usage:
 *   node scripts/pack-release.mjs [outputDirectory]
 */

import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { basename, dirname, join, resolve } from 'node:path'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const outputDirectory = resolve(root, process.argv[2] ?? 'dist')

const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
if (manifest.private === true) {
  console.error('package.json sets "private": true; refusing to pack a release artifact.')
  process.exit(1)
}

rmSync(outputDirectory, { recursive: true, force: true })
mkdirSync(outputDirectory, { recursive: true })

// npm drives its own executable name through npm_execpath, and falls back to a
// PATH lookup that needs a shell on Windows.
const npmExecPath = process.env.npm_execpath
const result = npmExecPath
  ? spawnSync(process.execPath, [npmExecPath, 'pack', '--pack-destination', outputDirectory, '--silent'], {
      cwd: root,
      stdio: 'inherit',
    })
  : spawnSync('npm', ['pack', '--pack-destination', outputDirectory, '--silent'], {
      cwd: root,
      stdio: 'inherit',
      shell: process.platform === 'win32',
    })

if (result.status !== 0) process.exit(result.status ?? 1)

const produced = readdirSync(outputDirectory).filter((name) => name.endsWith('.tgz'))
if (produced.length !== 1) {
  console.error(`expected npm to write exactly one tarball, found ${produced.length}: ${produced.join(', ')}`)
  process.exit(1)
}

// The archive must be named for the package alone, so npm must have removed the
// version; a prerelease version survives that step and breaks the release link.
const desired = `${manifest.name}.tgz`
if (produced[0] !== desired) {
  console.warn(`npm named the archive ${produced[0]}; publishing it as ${desired} for releases/latest/download.`)
  writeFileSync(join(outputDirectory, desired), readFileSync(join(outputDirectory, produced[0])))
  rmSync(join(outputDirectory, produced[0]))
  rmSync(join(root, produced[0]), { force: true })
}

const archive = join(outputDirectory, desired)
const digest = createHash('sha256').update(readFileSync(archive)).digest('hex')
writeFileSync(join(outputDirectory, 'SHA256SUMS'), `${digest}  ${basename(archive)}\n`)

console.log(`packed ${desired} (${manifest.name}@${manifest.version})`)
console.log(`sha256 ${digest}`)
