#!/usr/bin/env node
/**
 * Bump the package version for a release.
 *
 * `node scripts/bump-version.mjs <version>` sets package.json to an exact
 * version; `patch`, `minor`, and `major` bump the corresponding number and
 * clear the prerelease tag. It edits that one string in place so the manifest's
 * formatting survives, then prints the tag to push.
 */

import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join, resolve } from 'node:path'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const manifestPath = join(root, 'package.json')
const requested = process.argv[2]

if (!requested) {
  console.error('usage: node scripts/bump-version.mjs <version|patch|minor|major>')
  process.exit(1)
}

const source = readFileSync(manifestPath, 'utf8')
const current = JSON.parse(source).version
const match = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/.exec(current)
if (!match) {
  console.error(`package.json version ${current} is not SemVer; set the new version by hand.`)
  process.exit(1)
}

const [major, minor, patch] = [Number(match[1]), Number(match[2]), Number(match[3])]
let next
if (requested === 'patch') next = `${major}.${minor}.${patch + 1}`
else if (requested === 'minor') next = `${major}.${minor + 1}.0`
else if (requested === 'major') next = `${major + 1}.0.0`
else if (/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(requested)) next = requested
else {
  console.error(`"${requested}" is neither a SemVer version nor patch, minor, or major.`)
  process.exit(1)
}

if (next === current) {
  console.error(`package.json is already at ${current}.`)
  process.exit(1)
}

writeFileSync(manifestPath, source.replace(`"version": "${current}"`, `"version": "${next}"`))
console.log(`${current} -> ${next}`)
console.log('')
console.log('next steps:')
console.log(`  git add package.json && git commit -m "Release ${next}"`)
console.log(`  git tag v${next} && git push origin main --follow-tags`)
