import { createHash, randomUUID } from 'node:crypto'
import { constants, lstatSync, renameSync, unlinkSync } from 'node:fs'
import { link, lstat, mkdir, open, unlink } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'

// Keep the path selection aligned with dsh-home-paths without a runtime dependency.
export function rulesHome(value = process.env.DSH_HOME, home = homedir()) {
  if (!value?.trim()) return resolve(home, '.dsh')
  if (value === '~') return home
  if (/^~[/\\]/.test(value)) return join(home, value.slice(2))
  return resolve(value)
}

export const MAX_BYTES = 1024 * 1024
export class RulesError extends Error {
  constructor(code, status = 400) {
    super(code)
    this.code = code
    this.status = status
  }
}

function checkFile(info) {
  if (!info.isFile() || info.nlink !== 1n) throw new RulesError('special', 409)
  if (info.size > MAX_BYTES) throw new RulesError('large', 413)
}

export function snapshot(bytes) {
  let text
  try {
    text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes)
  } catch {
    throw new RulesError('encoding', 422)
  }
  if (text.includes('\0')) throw new RulesError('encoding', 422)
  return {
    revision: createHash('sha256').update(bytes).digest('hex'),
    content: text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n'),
    bom: text.startsWith('\uFEFF'),
    crlf: /\r\n/.test(text) && !/(^|[^\r])\n/.test(text),
  }
}

// The card only needs filesystem metadata. Never open or hash the file here.
async function inspectFile(file) {
  try {
    const info = await lstat(file, { bigint: true })
    checkFile(info)
    return info
  } catch (error) {
    if (error.code === 'ENOENT') return null
    throw error
  }
}

function metadata(info) {
  if (!info) return { size: 0, modifiedAt: null }
  const sec = info.mtimeNs / 1_000_000_000n
  const nsec = info.mtimeNs % 1_000_000_000n
  return { size: Number(info.size), modifiedAt: Number(sec) * 1e3 + Number(nsec) / 1e6 }
}

function fileStamp(info) {
  return `${info.dev}:${info.ino}:${info.ctimeNs}:${info.mtimeNs}:${info.size}:${info.mode}:${info.nlink}`
}

export async function readCurrent(file) {
  const before = await inspectFile(file)
  if (!before) return { ...metadata(null), revision: null, content: '', mode: 0o600, bom: false, crlf: false }
  let handle
  try {
    handle = await open(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
    const info = await handle.stat({ bigint: true })
    checkFile(info)
    if (before.ino !== info.ino || before.dev !== info.dev) throw new RulesError('changed', 409)
    const expectedSize = Number(info.size)
    const bytes = Buffer.alloc(expectedSize + 1)
    let offset = 0
    while (offset < bytes.length) {
      const { bytesRead } = await handle.read(bytes, offset, bytes.length - offset, offset)
      if (!bytesRead) break
      offset += bytesRead
    }
    const after = await handle.stat({ bigint: true })
    if (offset !== expectedSize || fileStamp(info) !== fileStamp(after)) throw new RulesError('changed', 409)
    const raw = bytes.subarray(0, offset)
    return { ...metadata(info), ...snapshot(raw), raw, mode: Number(info.mode) & 0o777, stamp: fileStamp(after), identity: `${after.dev}:${after.ino}` }
  } catch (error) {
    if (error.code === 'ENOENT') throw new RulesError('changed', 409)
    if (error.code === 'ELOOP') throw new RulesError('special', 409)
    throw error
  } finally {
    await handle?.close()
  }
}

// Finish asynchronous directory checks before taking the last content snapshot.
// Keep the final path check and mutation in one turn; POSIX has no rename-if-unchanged.
async function changeExisting(file, current, guard, change) {
  await guard()
  const latest = await readCurrent(file)
  if (latest.revision === null || latest.revision !== current.revision || latest.mode !== current.mode
    || (current.stamp !== undefined && latest.stamp !== current.stamp)) {
    throw new RulesError('changed', 409)
  }
  const entry = lstatSync(file, { throwIfNoEntry: false, bigint: true })
  if (!entry || fileStamp(entry) !== latest.stamp) throw new RulesError('changed', 409)
  change()
}

export function removeChecked(file, current, guard) {
  return changeExisting(file, current, guard, () => unlinkSync(file))
}

// Both the global editor and workspace distribution commit a checked snapshot.
// The caller is responsible for authorizing the directory and preserving backups.
export async function writeChecked(file, current, bytes, mode = current.mode, guard = async () => {}) {
  if (bytes.length > MAX_BYTES) throw new RulesError('large', 413)
  if (!(current.mode & 0o200)) throw new RulesError('permission', 403)
  const temp = `${file}.${randomUUID()}.tmp`
  const handle = await open(temp, 'wx', 0o600)
  let moved = false
  try {
    let written
    try {
      await handle.writeFile(bytes)
      await handle.chmod(mode)
      await handle.sync()
      written = await handle.stat({ bigint: true })
    } finally {
      await handle.close()
    }
    const check = () => guard(`${written.dev}:${written.ino}`)
    if (current.revision === null) {
      await check()
      try {
        await link(temp, file)
      } catch (error) {
        if (error.code === 'EEXIST') throw new RulesError('changed', 409)
        throw error
      }
      await unlink(temp).catch(() => {})
      moved = true
    } else {
      await changeExisting(file, current, check, () => renameSync(temp, file))
      moved = true
    }
    return { ...snapshot(bytes), ...metadata(written) }
  } finally {
    if (!moved) await unlink(temp).catch(() => {})
  }
}

// All callers share one fixed file. No browser-supplied file paths are accepted.
export function createRulesStore(directory) {
  const home = resolve(directory)
  const file = join(home, 'AGENTS.md')
  const path = home === resolve(homedir(), '.dsh') ? '~/.dsh/AGENTS.md' : file
  let tail = Promise.resolve()
  function enqueue(work) {
    const pending = tail.then(work)
    tail = pending.then(() => undefined, () => undefined)
    return pending
  }

  function view({ content, revision, bom, crlf, size, modifiedAt }) {
    return { path, content, revision, bom, crlf, size, modifiedAt, maxBytes: MAX_BYTES }
  }

  async function save({ revision, content }) {
    if (typeof content !== 'string' || !(revision === null || (typeof revision === 'string' && /^[a-f0-9]{64}$/.test(revision)))) {
      throw new RulesError('invalid')
    }
    if (content.includes('\0') || !content.isWellFormed()) throw new RulesError('encoding', 422)
    const current = await readCurrent(file)
    if (current.revision !== revision) throw new RulesError('changed', 409)
    const normalized = content.replace(/\r\n?/g, '\n')
    if (normalized === current.content) return view(current)
    if (!(current.mode & 0o200)) throw new RulesError('permission', 403)
    const bytes = Buffer.from((current.bom ? '\uFEFF' : '') + (current.crlf ? normalized.replaceAll('\n', '\r\n') : normalized))
    if (bytes.length > MAX_BYTES) throw new RulesError('large', 413)

    await mkdir(home, { recursive: true, mode: 0o700 })
    return view(await writeChecked(file, current, bytes))
  }

  return {
    status() {
      return enqueue(async () => ({ path, ...metadata(await inspectFile(file)), maxBytes: MAX_BYTES }))
    },
    load() {
      return enqueue(async () => view(await readCurrent(file)))
    },
    save(input) {
      return enqueue(() => save(input))
    },
  }
}
