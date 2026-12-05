#!/usr/bin/env node
/**
 * Verify a packed release artifact without installing it.
 *
 * The tarball is the artifact the market hands users, so this reads it back and
 * checks the facts a DSH installation depends on: the archive unpacks under
 * `package/`, its manifest version matches the release, it declares
 * `dsh.bundle.patch`, and every file the plugin loads at runtime is inside the
 * archive. It also checks that the version-free asset name is the one a
 * `releases/latest/download/` link resolves.
 *
 * Usage:
 *   node scripts/verify-release.mjs dist/dsh-image-merge.tgz [expectedVersion]
 */

import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { basename, resolve } from 'node:path'

const archive = resolve(process.argv[2] ?? 'dist/dsh-image-merge.tgz')
const expectedVersion = process.argv[3]

if (!existsSync(archive)) {
  console.error(`no archive at ${archive}; run "npm run pack" first.`)
  process.exit(1)
}

const failures = []
const fail = (message) => failures.push(message)

let entries
try {
  entries = execFileSync('tar', ['-tzf', archive], { encoding: 'utf8' })
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
} catch (error) {
  console.error(`could not read ${archive}: ${error.message}`)
  process.exit(1)
}

if (!entries.every((entry) => entry.startsWith('package/'))) {
  fail('the archive does not unpack under a single package/ directory.')
}

let manifest
try {
  manifest = JSON.parse(execFileSync('tar', ['-xzOf', archive, 'package/package.json'], { encoding: 'utf8' }))
} catch (error) {
  console.error(`could not read package/package.json from ${archive}: ${error.message}`)
  process.exit(1)
}

const present = new Set(entries)
for (const path of ['package/README.md', 'package/LICENSE']) {
  if (!present.has(path)) fail(`${path} is missing from the archive.`)
}

const patch = manifest.dsh?.bundle?.patch
if (typeof patch !== 'string' || patch.length === 0) {
  fail('the packed manifest declares no dsh.bundle.patch, so DSH cannot install it as a bundle.')
} else if (!present.has(`package/${patch.replace(/^\.\//, '')}`)) {
  fail(`the packed manifest names ${patch}, which is not in the archive.`)
}

// DSH reads the locale metadata and the icon to show the plugin before it is
// activated, and the Client half is what the user actually sees.
for (const path of ['package/locale/en.json', 'package/locale/zh.json', 'package/locale/zh-Hant.json', 'package/icon.svg']) {
  if (!present.has(path)) fail(`${path} is missing from the archive.`)
}

if (expectedVersion && manifest.version !== expectedVersion) {
  fail(`the archive carries version ${manifest.version}, but the release is ${expectedVersion}.`)
}

// During a prerelease npm keeps the version in the filename, which would make
// releases/latest/download/<name>.tgz miss on every later release.
const expectedName = `${manifest.name}.tgz`
if (basename(archive) !== expectedName) {
  fail(`the asset is named ${basename(archive)}; releases/latest/download expects ${expectedName}.`)
}

if (failures.length > 0) {
  console.error(`verifying ${basename(archive)} failed:`)
  for (const message of failures) console.error(`  - ${message}`)
  process.exit(1)
}

const size = readFileSync(archive).length
console.log(`verified ${basename(archive)}: ${manifest.name}@${manifest.version}, ${entries.length} entries, ${size} bytes.`)
if (manifest.dsh?.client) console.log(`client platform ${manifest.dsh.client.platform}`)
console.log(`patch ${patch} present at package/${patch.replace(/^\.\//, '')}`)
