#!/usr/bin/env node
/**
 * Optional local enhancement for DSH Desktop 0.4.0-rc.1.
 *
 * Adds GitHub version checks to the stock "版本信息" panel for plugins
 * installed from a pinned GitHub commit. The host already knows how to
 * install a newer pinned Git spec; this patch exposes that existing flow.
 *
 * Usage:
 *   node apply.mjs [path/to/Resources/app] [--check]
 *
 * Default path: /Applications/DeepSeek Harness.app/Contents/Resources/app
 * The app must first be running from an unpacked Resources/app directory
 * (for example, the layout produced by dsh-purge). This tool edits only that
 * unpacked copy, keeps .dsh-git-update.orig backups, and is idempotent.
 */
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { copyFile, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const DATA = JSON.parse(await readFile(join(HERE, 'patch-data.json'), 'utf8'))
const sha256 = (text) => createHash('sha256').update(text).digest('hex')

export function patchText(text, spec) {
  if (sha256(text) === spec.sha256) {
    for (const [from, to] of spec.replacements) {
      if (text.split(from).length !== 2) throw new Error(`补丁锚点不唯一：${from.slice(0, 72)}`)
      text = text.replace(from, to)
    }
    return { text, changed: true }
  }
  const already = text.includes('async function listGitVersions(manager, target, name, signal)') ||
    /pkg\.update\s*===\s*`registry`\s*\|\|\s*pkg\.update\s*===\s*`git`/.test(text)
  if (already) return { text, changed: false }
  throw new Error(`文件与 DSH ${DATA.dshVersion} 官方原件不匹配，也未检测到补丁标记`)
}

async function patchFile(targetRoot, spec, check) {
  const file = join(targetRoot, spec.path)
  if (!existsSync(file)) throw new Error(`找不到文件：${file}`)
  const before = await readFile(file, 'utf8')
  const result = patchText(before, spec)
  if (result.changed && !check) {
    const backup = `${file}.dsh-git-update.orig`
    if (!existsSync(backup)) await copyFile(file, backup)
    const tmp = `${file}.dsh-git-update.tmp-${process.pid}`
    await writeFile(tmp, result.text, 'utf8')
    // rename is atomic on the same filesystem; an interrupted write keeps the old file.
    await rename(tmp, file)
  }
  return result.changed
}

async function main() {
  const args = process.argv.slice(2)
  const check = args.includes('--check')
  const target = resolve(args.find((arg) => !arg.startsWith('--')) ??
    '/Applications/DeepSeek Harness.app/Contents/Resources/app')
  console.log(`目标：${target}`)
  console.log(`适配 DSH ${DATA.dshVersion}`)
  let changed = 0
  for (const spec of [DATA.host, DATA.client]) {
    const result = await patchFile(target, spec, check)
    changed += result ? 1 : 0
    console.log(`${result ? (check ? '待补丁' : '已补丁') : '已是补丁版'}：${spec.path}`)
  }
  if (changed > 0 && !check) console.log('完成。完全退出并重新打开 DSH 后生效。')
  else if (changed === 0) console.log('无需改动。')
  else console.log('仅检查，未写入文件。')
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main()
}
