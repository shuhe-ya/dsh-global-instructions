import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { constants } from 'node:fs'
import { link, lstat, mkdir, open, realpath, unlink } from 'node:fs/promises'
import { homedir } from 'node:os'
import { isAbsolute, join, resolve } from 'node:path'
import { MAX_BYTES, readCurrent, removeChecked, rulesHome, RulesError, snapshot, writeChecked } from './rules.js'

const hash = /^[a-f0-9]{64}$/
const invalid = () => { throw new RulesError('invalid') }
const stale = () => { throw new RulesError('stale', 409) }
const corrupt = () => { throw new RulesError('damaged', 409) }
const key = value => typeof value === 'string' && value.length > 0 && value.length <= 256
const fingerprint = file => ({ revision: file.revision, mode: file.mode })
const matches = (a, b) => a.revision === b.revision && a.mode === b.mode
const same = (a, b) => matches(a, b) && a.directory === b.directory && a.root === b.root
const sameDirectory = (a, b) => a.root === b.root && a.directory === b.directory
const exact = (obj, fields) => obj && typeof obj === 'object' && !Array.isArray(obj)
  && fields.length === Object.keys(obj).length && fields.every(field => Object.hasOwn(obj, field))

export function fileError(error) {
  if (error instanceof RulesError) return error.code
  if (['EACCES', 'EPERM', 'EROFS'].includes(error.code)) return 'permission'
  if (['ENOSPC', 'EDQUOT'].includes(error.code)) return 'space'
  if (['ENOENT', 'ENOTDIR'].includes(error.code)) return 'unavailable'
  return 'storage'
}

function bytesOf(text) {
  if (typeof text !== 'string' || !text.isWellFormed() || text.includes('\0')) invalid()
  const bytes = Buffer.from(text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n'))
  if (bytes.length > MAX_BYTES) throw new RulesError('large', 413)
  if (!bytes.toString().trim()) throw new RulesError('blank')
  return bytes
}

// Content-addressed Markdown keeps the catalog body-free. A version is never
// overwritten, even when its last workspace is detached or the card is removed.
function repository(home) {
  const folder = join(home, 'local-global-instructions')
  const index = join(folder, 'catalog.json')
  const lock = join(folder, 'writing.lock')
  function versionFile(revision) {
    if (typeof revision !== 'string' || !hash.test(revision)) corrupt()
    return join(folder, revision + '.md')
  }
  async function checkFolder(create = false) {
    let info
    try { info = await lstat(folder) } catch (error) {
      if (error.code !== 'ENOENT') throw error
      if (!create) return false
      try { await mkdir(folder, { recursive: true, mode: 0o700 }) } catch (mkError) {
        if (['EEXIST', 'ENOTDIR'].includes(mkError.code)) throw new RulesError('privateDir', 403)
        throw mkError
      }
      info = await lstat(folder)
    }
    if (info.isSymbolicLink() || !info.isDirectory() || (info.mode & 0o077)) throw new RulesError('privateDir', 403)
    // Allow $DSH_HOME itself (or an ancestor) to be a symlink, while ensuring
    // the repository folder is a real directory directly inside it.
    if (await realpath(folder) !== join(await realpath(home), 'local-global-instructions')) throw new RulesError('privateDir', 403)
    return true
  }
  async function read() {
    const current = await checkFolder() ? await readCurrent(index) : { revision: null, mode: 0o600 }
    let data = { version: 1, documents: [], links: [], pending: null }
    if (current.revision !== null) {
      try { data = JSON.parse(current.content) } catch { corrupt() }
      if (data?.version !== 1 || !Array.isArray(data.documents) || !Array.isArray(data.links)) corrupt()
      if (data.detached !== undefined && (!Array.isArray(data.detached) || !data.detached.every(record =>
        typeof record?.root === 'string' && key(record.directory) && hash.test(record.applied?.revision)
        && (record.original?.revision === null || hash.test(record.original?.revision))
        && Number.isInteger(record.original?.mode) && record.original.mode >= 0 && record.original.mode <= 0o777))) corrupt()
      if (!data.documents.every(d => key(d?.id) && key(d.name) && hash.test(d.hash) && Number.isFinite(d.modifiedAt))
        || !data.links.every(l => key(l?.workspaceId) && hash.test(l.applied?.revision) && data.documents.some(d => d.id === l.ruleId))
        || new Set(data.documents.map(d => d.id)).size !== data.documents.length
        || new Set(data.links.map(l => l.workspaceId)).size !== data.links.length) corrupt()
    }
    return { data, revision: current.revision, mode: current.mode }
  }
  async function persist(state) {
    const bytes = Buffer.from(JSON.stringify(state.data))
    try {
      const result = await writeChecked(index, { revision: state.revision, mode: state.mode ?? 0o600 }, bytes, 0o600)
      state.revision = result.revision
      state.mode = 0o600
    } catch (error) {
      state.persistFailed = true
      throw error
    }
  }
  async function load(revision) {
    const record = await readCurrent(versionFile(revision))
    if (record.revision !== revision) corrupt()
    return record
  }
  async function preserve(bytes) {
    const revision = snapshot(bytes).revision
    const path = versionFile(revision)
    const current = await readCurrent(path)
    if (current.revision === null) await writeChecked(path, current, bytes)
    else if (current.revision !== revision) corrupt()
    return path
  }
  const busy = () => { throw new RulesError('busy', 409) }
  async function readLockOwner() {
    let handle
    try {
      handle = await open(lock, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
      const info = await handle.stat({ bigint: true })
      if (!info.isFile() || info.size > 64n) return null
      const buf = Buffer.alloc(Number(info.size) + 1)
      const { bytesRead } = await handle.read(buf, 0, buf.length, 0)
      return { identity: `${info.dev}:${info.ino}`, content: buf.subarray(0, bytesRead).toString('utf8') }
    } catch (error) {
      if (error.code === 'ENOENT') return { absent: true }
      return null
    } finally {
      await handle?.close()
    }
  }
  async function recoverLock() {
    // Serialize stale-lock recovery on the directory, whose identity survives
    // unlinking writing.lock. Never use elapsed time to evict a slow writer.
    if (process.platform !== 'linux') busy()
    const dir = await open(folder, constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW)
    try {
      const status = await new Promise((resolve, reject) => {
        const child = spawn('/usr/bin/flock', ['-n', '3'], {
          stdio: ['ignore', 'ignore', 'ignore', dir.fd], timeout: 2000,
        })
        child.once('error', () => reject(new RulesError('busy', 409)))
        child.once('close', resolve)
      })
      if (status !== 0) busy()
      const owner = await readLockOwner()
      if (owner?.absent) return
      if (!owner) busy()
      if (!/^[1-9]\d{0,9}$/.test(owner.content) || Number(owner.content) > 2147483647) busy()
      let exited = false
      try { process.kill(Number(owner.content), 0) } catch (error) { exited = error.code === 'ESRCH' }
      if (!exited) busy()
      // A live owner may have exited and released its lock during the probe.
      const latest = await readLockOwner()
      if (latest?.absent) return
      if (!latest || latest.identity !== owner.identity || latest.content !== owner.content) busy()
      await unlink(lock).catch(error => { if (error.code !== 'ENOENT') throw error })
    } finally {
      await dir.close()
    }
  }
  async function claimLock() {
    const temp = join(folder, `writing.${randomUUID()}.tmp`)
    const handle = await open(temp, 'wx', 0o600)
    let held
    try {
      await handle.writeFile(String(process.pid))
      held = await handle.stat({ bigint: true })
    } catch (error) {
      await handle.close()
      await unlink(temp).catch(() => {})
      throw error
    }
    await handle.close()
    try {
      await link(temp, lock)
      return held
    } finally {
      await unlink(temp).catch(() => {})
    }
  }
  async function exclusive(fn) {
    await checkFolder(true)
    let held
    try { held = await claimLock() } catch (error) {
      if (error.code !== 'EEXIST') throw error
      await recoverLock()
      try { held = await claimLock() } catch (retry) {
        if (retry.code === 'EEXIST') busy()
        throw retry
      }
    }
    try {
      return await fn()
    } finally {
      try {
        const current = await lstat(lock, { bigint: true })
        if (held.dev === current.dev && held.ino === current.ino) await unlink(lock)
      } catch {}
    }
  }
  return { read, persist, preserve, load, exclusive, folder }
}

// Only the live registry supplies paths. Never use a client path, a stored
// title, or an old association as authority to open a workspace directory.
export function createLibrary(home, registry, agentsHome = process.env.DSH_AGENTS_HOME) {
  home = resolve(home)
  const repo = repository(home)
  const reviews = new Map()
  const reserved = new Set([home, repo.folder, resolve(homedir(), '.agents')])
  if (agentsHome?.trim()) reserved.add(rulesHome(agentsHome))
  // Registry paths are canonical. A configured global root can itself be a symlink.
  async function protectedRoots() {
    const roots = new Set(reserved)
    for (const path of reserved) {
      try { roots.add(await realpath(path)) } catch (error) {
        if (!['ENOENT', 'ENOTDIR'].includes(error.code)) throw error
      }
    }
    try { roots.add(join(await realpath(home), 'local-global-instructions')) } catch (error) {
      if (!['ENOENT', 'ENOTDIR'].includes(error.code)) throw error
    }
    return roots
  }
  function entry(id) {
    if (!key(id)) invalid()
    const workspace = registry.get(id)
    if (!workspace || workspace.id !== id || !isAbsolute(workspace.path) || reserved.has(workspace.path)) {
      throw new RulesError('unavailable', 409)
    }
    return workspace
  }
  async function directory(id, roots) {
    const { path: root, title } = entry(id)
    if ((roots ?? await protectedRoots()).has(root)) throw new RulesError('unavailable', 409)
    const info = await lstat(root, { bigint: true })
    if (!info.isDirectory() || await realpath(root) !== root) throw new RulesError('unavailable', 409)
    return { root, title, directory: `${info.dev}:${info.ino}` }
  }
  async function inspect(id, expected, roots) {
    const dir = await directory(id, roots)
    if (expected && (dir.root !== expected.root || dir.directory !== expected.directory)) throw new RulesError('moved', 409)
    const file = join(dir.root, 'AGENTS.md')
    const disk = await readCurrent(file)
    return { ...dir, file, disk, ...fingerprint(disk) }
  }
  function setLink(data, id, link, sourceId) {
    data.links = data.links.filter(l => l.workspaceId !== id && l.workspaceId !== sourceId)
    if (link) {
      data.links.push(link)
      if (data.detached) data.detached = data.detached.filter(record => !sameDirectory(record, link))
    }
  }
  // A metadata-only unlink leaves the managed file on disk. Keep the original
  // fingerprint independently of both the old registration and the document.
  function rememberOriginal(data, { root, directory, applied, original }, identity) {
    const record = { root, directory, applied, original, identity }
    data.detached = [...(data.detached ?? []).filter(item => !sameDirectory(item, record)), record]
  }
  // A pre-write record covers failure between committing the project file and
  // updating its association. Reads reconcile it in memory only, never on disk.
  async function readState() {
    const state = await repo.read()
    const { pending } = state.data
    if (pending) {
      const { id, before, after, link, sourceId, identity } = pending
      const old = state.data.links.find(l => l.workspaceId === (sourceId ?? id))
      if (sourceId && (!old || !link || !sameDirectory(old, link))) corrupt()
      if (!key(id) || !before || !after || (!old && !link)
        || (link && (link.workspaceId !== id || !state.data.documents.some(d => d.id === link.ruleId)
          || !hash.test(link.applied?.revision) || !matches(link.applied, after)))) corrupt()
      let current
      try { current = await inspect(id, before) } catch (error) {
        if (!(error instanceof RulesError || error.syscall)) throw error
      }
      if (identity && !old && current?.disk.identity !== identity) {
        // A different file cannot prove the write succeeded. If the directory
        // is offline, retain a possible backup tied to the exact staged file.
        if (!current && !state.data.detached?.some(row => sameDirectory(row, link))) {
          rememberOriginal(state.data, link, identity)
        }
      } else if (current && same(current, after)) setLink(state.data, id, link, sourceId)
      else if (!current || !same(current, before)) {
        // Keep the last confirmed owner (or the first attachment's backup).
        // Never infer authority to overwrite a third version from the journal.
        setLink(state.data, old?.workspaceId ?? id, { ...(old ?? link), interrupted: true })
      }
      state.data.pending = null
    }
    // The same journal bytes can resolve differently if the workspace changes
    // between the picker, review and commit. Bind the token to that outcome too.
    state.viewRevision = pending
      ? snapshot(Buffer.from(JSON.stringify([state.revision, state.data.links, state.data.detached]))).revision
      : state.revision
    return state
  }
  async function catalog({ data, viewRevision: revision }) {
    // Only inspect registered links, never arbitrary picker candidates. Report
    // current disk state without persisting warnings or returning file bodies.
    const issues = new Map()
    const roots = await protectedRoots()
    for (const link of data.links) {
      const id = link.workspaceId
      if (!registry.get(id)) continue
      try {
        const current = await inspect(id, link, roots)
        if (!matches(current, link.applied)) issues.set(id, 'changed')
      } catch (error) {
        if (!(error instanceof RulesError || error.syscall)) throw error
        issues.set(id, fileError(error))
      }
    }
    return {
      revision, folder: repo.folder,
      workspaces: registry.list().filter(w => !roots.has(w.path)).map(({ id, title, path }) => ({ workspaceId: id, title, path })),
      documents: data.documents.map(({ id, name, hash, modifiedAt }) => ({
        id, name, modifiedAt,
        workspaces: data.links.filter(l => l.ruleId === id).map(l => ({
          workspaceId: l.workspaceId, title: registry.get(l.workspaceId)?.title ?? l.title,
          outdated: l.applied.revision !== hash || Boolean(l.interrupted) || issues.has(l.workspaceId),
          missing: !registry.get(l.workspaceId), issue: issues.get(l.workspaceId),
          ...(l.interrupted && { interrupted: true }),
        })),
      })),
    }
  }
  function getDocument(data, id) {
    const doc = data.documents.find(d => d.id === id)
    if (!doc) stale()
    return doc
  }
  function changeFor(data, change) {
    if (!change || typeof change !== 'object' || Array.isArray(change)) invalid()
    const { op, id } = change
    const fields = { save: ['name', 'content'], assign: ['workspaceIds'], delete: [] }
    if (!Object.hasOwn(fields, op) || !exact(change, ['op', 'id', 'revision', ...fields[op]])) invalid()
    const original = id === null && op === 'save' ? null : getDocument(data, id)
    const ruleId = original?.id ?? randomUUID()
    const previous = data.links.filter(l => l.ruleId === ruleId).map(l => l.workspaceId)
    let doc = original
    let bytes
    let selected = previous
    if (op === 'save') {
      if (!key(change.name) || /[\x00-\x1f\x7f]/.test(change.name) || !change.name.isWellFormed()) invalid()
      const name = change.name.trim()
      if (!name || name.length > 80) invalid()
      if (data.documents.some(d => d.id !== id && d.name === name)) throw new RulesError('duplicate', 409)
      bytes = bytesOf(change.content)
      doc = { id: ruleId, name, hash: snapshot(bytes).revision, modifiedAt: Date.now() }
    } else if (op === 'delete') selected = []
    else {
      selected = change.workspaceIds
      if (!Array.isArray(selected) || !selected.every(key) || new Set(selected).size !== selected.length
        || selected.length > registry.list().length + previous.length) invalid()
    }
    return { op, doc, bytes, previous, selected }
  }
  async function inspectTarget(data, change, id) {
    const old = data.links.find(l => l.workspaceId === id)
    const attach = change.selected.includes(id)
    if (old && !registry.get(id)) {
      const title = old.title ?? id
      if (attach) return { id, title, kind: 'orphanKeep', link: old, keepMissing: true,
        needsApproval: false, compareRequired: false, changed: false }
      return { id, title, kind: 'orphanForget', link: null, forgetMissing: true,
        needsApproval: true, compareRequired: false, changed: false,
        previous: getDocument(data, old.ruleId).name }
    }
    let current
    try { current = await inspect(id, old) } catch (error) {
      const reason = fileError(error)
      const title = registry.get(id)?.title ?? old?.title ?? id
      if (reason === 'large' && attach && old?.ruleId !== change.doc.id) {
        return { id, title, kind: 'largeSkip', keepLarge: true, needsApproval: false, compareRequired: false, changed: false, reason }
      }
      if (!old || old.ruleId !== change.doc.id || !['unavailable', 'moved', 'large'].includes(reason)) throw error
      if (reason === 'large') {
        return { id, title, kind: attach ? 'largeKeep' : 'largeForget', keepLarge: attach, forgetLarge: !attach,
          linkedDirectory: { root: old.root, directory: old.directory },
          needsApproval: !attach, compareRequired: false, changed: false, reason }
      }
      if (attach) return { id, title, kind: 'unavailableKeep', keepUnavailable: true,
        needsApproval: false, compareRequired: false, changed: false, reason: fileError(error) }
      return { id, title, kind: 'unavailableForget', forgetUnavailable: true,
        linkedDirectory: { root: old.root, directory: old.directory },
        needsApproval: true, compareRequired: false, changed: false, reason: fileError(error),
        previous: getDocument(data, old.ruleId).name }
    }
    const { root, directory, title, disk } = current
    const before = { root, directory, ...fingerprint(disk) }
    const source = !old && data.links.find(l => l.root === root || l.directory === directory)
    if (source && (!sameDirectory(source, before) || registry.get(source.workspaceId))) throw new RulesError('moved', 409)
    // Never transfer a backup based on a display name, path alone, or file contents alone.
    const retained = !old && !source && data.detached?.find(r => sameDirectory(r, before) && matches(r.applied, disk)
      && (!r.identity || r.identity === disk.identity))
    const prior = old || source || retained
    const reconnect = Boolean(source || retained)
    const original = prior?.original ?? fingerprint(disk)
    if (prior && original.revision !== null) await repo.load(original.revision)
    const applied = attach ? { revision: change.doc.hash, mode: disk.mode } : original
    const link = attach ? { workspaceId: id, title, root, directory, original, applied, ruleId: change.doc.id } : null
    const after = { root, directory, ...applied }
    const changed = Boolean(prior && (prior.interrupted || !matches(prior.applied, before)))
    if (!matches(before, after) && !(disk.mode & 0o200)) throw new RulesError('permission', 403)
    const kind = !attach ? (original.revision === null ? 'archive' : 'restore')
      : source && source.ruleId !== change.doc.id ? 'reconnectSwitch'
        : reconnect ? 'reconnect' : old && old.ruleId !== change.doc.id ? 'switchRule'
        : matches(before, after) ? (old ? 'unchanged' : 'adopt')
          : disk.revision === null ? 'createFile' : old ? 'updateFile' : 'replaceFile'
    const needsApproval = !attach || changed || reconnect || kind === 'replaceFile' || kind === 'switchRule'
    return { id, title, before, after, link, kind, changed, interrupted: prior?.interrupted, needsApproval, compareRequired: needsApproval,
      sourceId: source?.workspaceId, previous: prior?.ruleId ? getDocument(data, prior.ruleId).name : null }
  }
  async function review(input) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) invalid()
    const state = await readState()
    if (state.viewRevision !== input?.revision) stale()
    const change = changeFor(state.data, input)
    if (change.op === 'assign') change.bytes = (await repo.load(change.doc.hash)).raw
    const previous = new Set(change.previous)
    const selected = new Set(change.selected)
    let ids = [...new Set([...previous, ...selected])]
    if (change.op === 'assign') {
      const toggled = ids.filter(id => previous.has(id) !== selected.has(id))
      // With no checkbox changes, the picker doubles as an explicit sync retry.
      if (toggled.length) ids = toggled
    }
    const inspected = []
    for (const id of ids) {
      try { inspected.push(await inspectTarget(state.data, change, id)) } catch (error) {
        const old = state.data.links.find(l => l.workspaceId === id)
        inspected.push({ id, title: registry.get(id)?.title ?? old?.title ?? id, error: fileError(error) })
      }
    }
    // The old ID and the replacement ID describe a single, confirmed handoff.
    const transfers = new Set(inspected.map(t => t.sourceId).filter(Boolean))
    const seenRoots = new Set()
    const seenInodes = new Set()
    const targets = inspected.filter(t => !transfers.has(t.id)).map(target => {
      if (target.link && !target.error) {
        if (seenRoots.has(target.link.root) || seenInodes.has(target.link.directory)) {
          return { id: target.id, title: target.title, error: 'moved' }
        }
        seenRoots.add(target.link.root)
        seenInodes.add(target.link.directory)
      }
      return target
    })
    const expires = Date.now() + 10 * 60_000
    const token = randomUUID()
    while (reviews.size >= 12) reviews.delete(reviews.keys().next().value)
    reviews.set(token, { change, targets, expires, revision: state.viewRevision, compared: new Set() })
    return { token, items: targets.map(({ id, title, kind, previous, changed, interrupted, needsApproval, compareRequired, reason, error }) =>
      ({ id, title, kind, previous, changed, interrupted, needsApproval, compareRequired, reason, error })) }
  }
  function lookup(token) {
    const review = reviews.get(token)
    if (!review || review.expires < Date.now()) {
      reviews.delete(token)
      throw new RulesError('expired', 409)
    }
    return review
  }
  async function targetBytes(target, change) {
    if (target.link) return change.bytes
    return target.after.revision === null ? null : (await repo.load(target.after.revision)).raw
  }
  async function compare(token, workspaceId) {
    const review = lookup(token)
    const target = review.targets.find(t => t.id === workspaceId && !t.error && t.before)
    if (!target) invalid()
    const current = await inspect(target.id)
    if (!same(current, target.before)) stale()
    const bytes = await targetBytes(target, review.change)
    const after = bytes === null ? null : snapshot(bytes).content
    review.compared.add(workspaceId)
    return { before: current.disk.revision === null ? null : current.disk.content, after,
      formatOnly: current.disk.revision !== null && after !== null && current.disk.content === after && !matches(target.before, target.after) }
  }
  async function distribute(state, change, target) {
    const { id, before, after, link, sourceId } = target
    const current = await inspect(id, before)
    if (!same(current, before)) throw new RulesError('changed', 409)
    const bytes = await targetBytes(target, change)
    const backup = current.disk.raw ? await repo.preserve(current.disk.raw) : null
    const guard = async () => {
      const dir = await directory(id)
      if (dir.root !== before.root || dir.directory !== before.directory) throw new RulesError('moved', 409)
      if (sourceId && registry.get(sourceId)) stale()
      if (link && state.data.links.some(l => l.workspaceId !== id && l.workspaceId !== sourceId && (l.root === link.root || l.directory === link.directory))) {
        throw new RulesError('moved', 409)
      }
    }
    if (!matches(before, after)) {
      await guard()
      const journal = async identity => {
        state.data.pending = { id, before, after, link, sourceId, identity }
        await repo.persist(state)
        await guard()
      }
      try {
        if (bytes !== null) await writeChecked(current.file, current.disk, bytes, after.mode, journal)
        else {
          if (!backup || link) throw new RulesError('changed', 409)
          await removeChecked(current.file, current.disk, journal)
        }
      } catch (error) {
        // We know the checked write was refused. Do not let recovery infer a
        // successful attachment from a file created independently in the gap.
        if (state.data.pending && !state.persistFailed && error instanceof RulesError) {
          state.data.pending = null
          await repo.persist(state)
        }
        throw error
      }
    } else {
      await guard()
      if (!same(await inspect(id, before), before)) stale()
    }
    setLink(state.data, id, link, sourceId)
    state.data.pending = null
    await repo.persist(state)
    return backup
  }
  async function commit(token, approvals) {
    const review = lookup(token)
    const { change, targets } = review
    if (!Array.isArray(approvals) || !approvals.every(key) || targets.some(t => t.error)) invalid()
    return repo.exclusive(async () => {
      const state = await readState()
      if (state.viewRevision !== review.revision) stale()
      if (targets.some(t => t.needsApproval && !approvals.includes(t.id)
        || t.compareRequired && !review.compared.has(t.id))) {
        throw new RulesError('unconfirmed', 409)
      }
      if (reviews.get(token) !== review) throw new RulesError('expired', 409)
      reviews.delete(token)
      const { doc, op } = change
      if (op === 'save') {
        await repo.preserve(change.bytes)
        state.data.documents = [doc, ...state.data.documents.filter(d => d.id !== doc.id)]
        await repo.persist(state)
      }
      const results = []
      for (const target of targets) {
        const { id, title, kind } = target
        try {
          if (target.keepMissing || target.keepUnavailable || target.keepLarge) {
            results.push({ id, title, kind, incomplete: true })
            continue
          }
          if (target.forgetMissing || target.forgetUnavailable || target.forgetLarge) {
            if (target.forgetMissing && registry.get(id)) throw new RulesError('stale', 409)
            if (target.forgetLarge) {
              let stillLarge = false
              try { await inspect(id, target.linkedDirectory) } catch (error) {
                if (fileError(error) !== 'large') stale()
                stillLarge = true
              }
              if (!stillLarge) stale()
            }
            if (target.forgetUnavailable) {
              let restored = false
              try {
                const dir = await directory(id)
                restored = dir.root === target.linkedDirectory.root && dir.directory === target.linkedDirectory.directory
              } catch (error) { if (fileError(error) !== 'unavailable') throw error }
              if (restored) throw new RulesError('stale', 409)
            }
            rememberOriginal(state.data, state.data.links.find(l => l.workspaceId === id))
            setLink(state.data, id, null)
            await repo.persist(state)
            results.push({ id, title, kind })
            continue
          }
          const backup = await distribute(state, change, target)
          results.push({ id, title, kind, backup, ...(['switchRule', 'reconnectSwitch'].includes(kind) && { previous: target.previous }) })
        } catch (error) {
          results.push({ id, title, error: fileError(error) })
          // Never use a speculative in-memory binding after an I/O failure.
          // Do not start more file operations if bookkeeping could not finish.
          if (state.persistFailed || state.data.pending || !['changed', 'moved', 'unavailable', 'permission', 'special', 'large'].includes(fileError(error))) {
            for (const rest of targets.slice(results.length)) results.push({ id: rest.id, title: rest.title, error: 'skipped' })
            break
          }
        }
      }
      const complete = results.every(r => !r.error && !r.incomplete)
      if (op === 'delete' && complete) {
        state.data.documents = state.data.documents.filter(d => d.id !== doc.id)
        await repo.persist(state)
      }
      return { id: doc.id, complete, results, catalog: await catalog(await readState()) }
    })
  }
  return async input => {
    const action = input?.action
    if (action === 'catalog' && exact(input, ['action'])) return catalog(await readState())
    if (action === 'document' && exact(input, ['action', 'id'])) {
      const { data, viewRevision: revision } = await readState()
      const doc = getDocument(data, input.id)
      return { id: doc.id, name: doc.name, revision, content: (await repo.load(doc.hash)).content }
    }
    if (action === 'workspace' && exact(input, ['action', 'workspaceId'])) {
      const { disk, title } = await inspect(input.workspaceId)
      if (disk.revision === null) throw new RulesError('noFile', 404)
      return { name: title, content: disk.content }
    }
    if (action === 'review' && exact(input, ['action', 'change'])) return review(input.change)
    if (action === 'compare' && exact(input, ['action', 'token', 'workspaceId'])) return compare(input.token, input.workspaceId)
    if (action === 'commit' && exact(input, ['action', 'token', 'approvals'])) return commit(input.token, input.approvals)
    invalid()
  }
}
