#!/usr/bin/env node
/**
 * Release preflight.
 *
 * Run before tagging `v<package.json version>`. It answers the three questions a
 * failed release would otherwise answer slowly:
 *
 *   - Does the tag name the version that is actually in package.json?
 *   - Does the manifest still declare an installable `dsh.bundle.patch`?
 *   - Will the packed tarball carry every file the plugin loads at runtime?
 *
 * Exits non-zero with one reason per failure. No dependencies, and no `npm`
 * subprocess, so it runs the same way on Windows and in CI.
 *
 * Usage:
 *   node scripts/preflight.mjs            # check the working tree
 *   node scripts/preflight.mjs v1.0.1     # also require this tag's version
 */

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join, relative, resolve, sep } from 'node:path'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const failures = []

function fail(message) {
  failures.push(message)
}

function readManifest() {
  return JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
}

/**
 * Resolve the manifest `files` entries the way npm does for this package:
 * literal paths, and `dir/*` patterns that include the directory's files.
 * npm always adds package.json, README, and LICENSE regardless of the array.
 */
function packedFiles(manifest) {
  const paths = new Set(['package.json', 'README.md', 'LICENSE'])

  const addFile = (relativePath) => {
    const absolute = join(root, relativePath)
    if (existsSync(absolute) && statSync(absolute).isFile()) paths.add(relativePath)
  }

  const addDirectory = (relativePath) => {
    const absolute = join(root, relativePath)
    if (!existsSync(absolute) || !statSync(absolute).isDirectory()) return
    for (const entry of readdirSync(absolute, { recursive: true, withFileTypes: true })) {
      if (!entry.isFile()) continue
      const parent = entry.parentPath ?? entry.path
      paths.add(relative(root, join(parent, entry.name)).replace(/\\/g, '/'))
    }
  }

  for (const entry of manifest.files ?? []) {
    const normalized = String(entry).replace(/\\/g, '/')
    if (normalized.endsWith('/*')) addDirectory(normalized.slice(0, -2))
    else if (normalized.includes('*')) {
      const parent = normalized.slice(0, normalized.lastIndexOf('/'))
      const suffix = normalized.slice(normalized.lastIndexOf('/') + 1).replace('*', '')
      const absolute = join(root, parent)
      if (!existsSync(absolute)) continue
      for (const name of readdirSync(absolute)) {
        if (name.endsWith(suffix)) addFile(`${parent}/${name}`)
      }
    } else addFile(normalized)
  }
  return paths
}

function checkManifest(manifest) {
  if (typeof manifest.dsh?.bundle?.patch !== 'string' || manifest.dsh.bundle.patch.length === 0) {
    fail('package.json declares no dsh.bundle.patch; without it the DSH market cannot install the package.')
  } else if (!existsSync(join(root, manifest.dsh.bundle.patch))) {
    fail(`dsh.bundle.patch names ${manifest.dsh.bundle.patch}, which does not exist.`)
  }
  if (manifest.private === true) {
    fail('package.json sets "private": true; installation still works, but a registry publish would be refused.')
  }
  if (typeof manifest.repository !== 'string' && typeof manifest.repository?.url !== 'string') {
    fail('package.json declares no repository; the market entry and any registry publish are associated through it.')
  }
}

function checkExports(manifest) {
  const named = []
  for (const value of Object.values(manifest.exports ?? {})) {
    const target = typeof value === 'string' ? value : value?.default
    // A subpath pattern such as ./locale/*.json names a family, not one file;
    // checkPacked verifies the files it resolves to instead.
    if (typeof target === 'string' && target.startsWith('./') && !target.includes('*')) {
      named.push(target.slice(2))
    }
  }
  if (typeof manifest.dsh?.bundle?.patch === 'string') named.push(manifest.dsh.bundle.patch.replace(/^\.\//, ''))
  for (const target of named) {
    if (!existsSync(join(root, target))) fail(`exports or the patch name ${target}, which does not exist.`)
  }
}

function checkPacked(manifest, packed) {
  // DSH reads the patch to install, and the locale metadata and icon to show the
  // plugin before it is activated, so each must survive packaging.
  const required = new Set(['package.json', 'locale/en.json', 'locale/zh.json', 'locale/zh-Hant.json'])
  if (typeof manifest.dsh?.bundle?.patch === 'string') {
    required.add(manifest.dsh.bundle.patch.replace(/^\.\//, ''))
  }
  for (const [key, value] of Object.entries(manifest.exports ?? {})) {
    const target = typeof value === 'string' ? value : value?.default
    if (typeof target !== 'string' || !target.startsWith('./') || target.includes('*')) continue
    if (key.startsWith('./locale/') || key === './icon' || key === './client' || key === '.') {
      required.add(target.slice(2))
    }
  }
  for (const path of required) {
    if (!packed.has(path)) fail(`${path} is missing from the packed tarball; add it to the manifest "files" array.`)
  }

  const iconPath = (typeof manifest.exports?.['./icon'] === 'string' ? manifest.exports['./icon'] : 'icon.svg')
    .replace(/^\.\//, '')
  if (packed.has(iconPath)) {
    const size = statSync(join(root, iconPath)).size
    if (size > 256 * 1024) fail(`${iconPath} is ${size} bytes; DSH rejects an icon larger than 256 KiB.`)
  }
}

const tag = process.argv[2]
const manifest = readManifest()
const packed = packedFiles(manifest)
checkManifest(manifest)
checkExports(manifest)
checkPacked(manifest, packed)
if (tag && tag !== `v${manifest.version}`) {
  fail(`tag ${tag} does not match package.json version ${manifest.version}; expected v${manifest.version}.`)
}

if (failures.length > 0) {
  console.error('preflight failed:')
  for (const message of failures) console.error(`  - ${message}`)
  process.exit(1)
}

console.log(`preflight passed: ${manifest.name}@${manifest.version}, ${packed.size} files would be packed.`)
if (tag) console.log(`tag ${tag} matches package.json.`)
