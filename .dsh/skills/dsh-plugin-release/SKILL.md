---
name: dsh-plugin-release
description: Cut a release of this DSH plugin and keep it listed in the community market. Use when bumping the version, tagging, publishing a GitHub Release, fixing a failed release workflow, or submitting or updating the curated market entry.
whenToUse: The user asks to release, publish, ship, cut a version, tag, or update the marketplace listing for this repository.
---

# Releasing dsh-image-merge

`package.json` holds the version, and a `v<version>` tag is the only release
trigger. A tag that disagrees with the manifest is refused, so the two can never
drift. The version-free asset name is load-bearing: the market and the README
point at `releases/latest/download/dsh-image-merge.tgz`, which resolves the
`latest` tag at request time but takes the filename literally, so a versioned
name would 404 the moment the next release ships.

## Before tagging

Check the working tree, then bump. Both run offline.

```sh
npm run preflight
npm run version:bump -- patch
```

`preflight` fails on the mistakes that otherwise surface after the tag is
pushed: a missing `dsh.bundle.patch`, a patch file that does not exist, a file
listed in `files` that packaging would drop, an icon over 256 KiB, `private:
true`, a missing `repository`, and — when passed a tag — a tag that does not
match the manifest.

Choose the bump deliberately:

| Change | Bump |
|---|---|
| Fixes only, same behaviour | `patch` |
| New user-visible capability | `minor` |
| Something a user must adapt to | `major` |
| An exact version, including a prerelease | the literal version |

A `-prerelease` version is allowed but changes the asset name, because npm keeps
the version in the filename for prereleases. `pack-release.mjs` warns when that
happens and still publishes the version-free name.

## Release

```sh
git add package.json
git commit -m "Release 1.0.1"
git tag v1.0.1
git push origin main
git push origin v1.0.1
```

Pushing the tag runs `.github/workflows/release.yml`, which re-checks the tag
against `package.json`, packs the tarball, verifies it, and attaches three
assets: `dsh-image-merge.tgz`, `dsh-image-merge-<version>.tgz`, and
`SHA256SUMS`.

To reproduce the CI artifact locally:

```sh
npm run pack
npm run verify:release -- dist/dsh-image-merge.tgz <version>
```

`verify-release.mjs` reads the archive back instead of trusting the pack step:
it confirms the single `package/` root, the manifest version, an installable
`dsh.bundle.patch` whose file is present, the locale files and icon, and the
version-free asset name.

## Confirm the release

```sh
gh run list --repo Aaronlan2/dsh-image-merge --limit 3
gh release view v<version> --repo Aaronlan2/dsh-image-merge --json assets \
  --jq '.assets[] | "\(.name) \(.size)"'
```

Then prove the artifact installs, in a throwaway profile so no real profile is
touched:

```sh
export DSH_HOME="$(mktemp -d)"
dsh plugin --profile smoke add https://github.com/Aaronlan2/dsh-image-merge/releases/latest/download/dsh-image-merge.tgz
dsh --profile smoke --dump-config | grep -A2 dsh-image-merge
```

The install succeeds when the profile's `package.json` lists the package under
`dsh.profile.bundles` and `dump-config` shows a `dsh-image-merge` row. Delete the
temporary `DSH_HOME` afterwards. This is the only check that proves the released
bytes load in DSH; the offline checks prove the archive's shape instead.

## The market listing

Two things put this plugin in front of users, and they are independent:

| Mechanism | What it needs | Who does it |
|---|---|---|
| Topic discovery (`github.com/topics/dsh-plugin`) | The `dsh-plugin` topic, plus `dsh.bundle.patch` in `package.json` | Already satisfied |
| Curated listing on `awesome-dsh-plugin.com` | A one-file pull request | A human, once, then on change |

The listing lives at `release/awesome-dsh-plugin.yml` in this repository. Submit
it by copying it into a fork of `awesome-dsh-plugin/awesome-dsh-plugin` as
`data/plugins/Aaronlan2__dsh-image-merge.yml`, one file, in one PR. Never edit
that repository's READMEs: they are generated from the entry files.

Its CI rejects a submission for a filename that does not match the `url`, a
`url` that is not `https://github.com/owner/repo`, an unknown `category`, a
`description.en` that is empty or spans lines, and a repository younger than one
day. A maintainer then reads the repository and checks every claim in the
description against the code, which is why an inaccurate line is the most common
reason a good plugin is sent back.

Update the entry whenever behaviour it describes changes. `category` must be one
of `agi ui usage theme model identity session memory tools wsl browser vision
voice docs skill workflow git notify dev security remote market fun`. A quote is
required around any description containing `: `, or YAML reads it as a nested
key.

## When something fails

| Symptom | Cause and fix |
|---|---|
| `tag v1.0.1 does not match package.json version 1.0.0` | The bump was not committed before tagging. Delete the tag, commit the bump, re-tag. |
| `dsh.bundle.patch names ./cordis.patch.yml, which does not exist` | The patch file was renamed or deleted. Restore it; it is what makes the package installable. |
| `X is missing from the packed tarball` | A runtime file is absent from the `files` array in `package.json`. Add it there. |
| The release exists but `latest/download/` 404s | The asset name carries a version. Exactly one asset must be named `dsh-image-merge.tgz`. |
| `npm named the archive dsh-image-merge-1.0.1.tgz` | A prerelease version. `pack-release.mjs` already republishes it under the version-free name. |
| `git push` fails with a connection reset or timeout | Transient here, not a repository problem. Retry; `git ls-remote origin` distinguishes a transport failure from an authentication one. |
| The workflow does not start | The tag was not pushed, or it does not match `v*`. Check `gh run list`. |
| A rerun of a released tag fails on the existing Release | The Release already exists. Delete it with `gh release delete v<version>`, or bump instead of reusing a version. |

## Never

- Move or reuse a published tag. Bump the version instead.
- publish to npm: this plugin ships GitHub-only, by choice, and a `private: true`
  manifest would refuse it anyway.
- Add `engines.dsh` casually. Declaring it makes that range the only
  compatibility rule, and a range without an explicit prerelease branch silently
  excludes every prerelease DSH build.
- Hand-edit the market's generated READMEs, or touch another author's entry.
