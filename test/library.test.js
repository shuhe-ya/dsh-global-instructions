import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { chmod, link, mkdir, mkdtempDisposable, readFile, readdir, realpath, rename, stat, symlink, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { createLibrary } from '../library.js'
import { rulesRoute } from '../index.js'
import { createRulesStore, MAX_BYTES } from '../rules.js'

async function fixture(t) {
  const dir = await mkdtempDisposable(join(tmpdir(), 'lgi-library-'))
  t.after(() => dir.remove())
  const root = await realpath(dir.path)
  const home = join(root, 'home')
  const entries = new Map()
  const path = id => join(root, id)
  const file = id => join(path(id), 'AGENTS.md')
  for (const id of ['a', 'b', 'c']) {
    await mkdir(path(id))
    entries.set(id, { id, title: id === 'c' ? 'C' : 'Same name', path: path(id) })
  }
  const registry = { get: id => entries.get(id), list: () => [...entries.values()] }
  const library = createLibrary(home, registry)
  const route = rulesRoute(createRulesStore(home), library)
  const catalog = () => library({ action: 'catalog' })
  const review = async change => library({ action: 'review', change: { revision: (await catalog()).revision, ...change } })
  const commit = (token, approvals = []) => library({ action: 'commit', token, approvals })
  const compare = (token, workspaceId) => library({ action: 'compare', token, workspaceId })
  const confirm = async ({ token, items }) => {
    const approvals = []
    for (const item of items) if (item.needsApproval) {
      if (item.compareRequired !== false) await compare(token, item.id)
      approvals.push(item.id)
    }
    return commit(token, approvals)
  }
  const save = async (name, content, id = null) => confirm(await review({ op: 'save', name, content, id }))
  const assign = async (id, ...workspaceIds) => confirm(await review({ op: 'assign', id, workspaceIds }))
  const read = id => readFile(file(id), 'utf8')
  return { root, home, registry, entries, route, path, file, read, library, catalog, review, commit, compare, confirm, save, assign }
}

test('opening and workspace import are read-only, imported text is independent', async t => {
  const f = await fixture(t)
  await writeFile(f.file('a'), '\uFEFFfirst\r\n')
  assert.equal((await f.catalog()).documents.length, 0)
  const imported = await f.library({ action: 'workspace', workspaceId: 'a' })
  assert.equal(imported.content, 'first\n')
  const { token } = await f.review({ op: 'save', name: 'One', content: imported.content, id: null })
  await assert.rejects(stat(f.home), { code: 'ENOENT' })
  const { id, catalog } = await f.commit(token)
  assert.equal(catalog.documents[0].workspaces.length, 0)
  assert.doesNotMatch(JSON.stringify(catalog), /first/)
  await writeFile(f.file('a'), 'other')
  const restarted = createLibrary(f.home, f.registry)
  assert.equal((await restarted({ action: 'document', id })).content, 'first\n')
  assert.equal(await f.read('a'), 'other')
  await assert.rejects(stat(join(f.home, 'AGENTS.md')), { code: 'ENOENT' })
  await assert.rejects(f.library({ action: 'workspace', workspaceId: 'b' }), { code: 'noFile' })
})

test('first replacement requires viewing before/after and confirming the exact target', async t => {
  const f = await fixture(t)
  await writeFile(f.file('a'), 'old')
  const { id } = await f.save('shared', 'new')
  const { token, items } = await f.review({ op: 'assign', id, workspaceIds: ['a', 'b'] })
  assert.deepEqual(items.map(i => i.kind), ['replaceFile', 'createFile'])
  assert.equal(await f.read('a'), 'old')
  await assert.rejects(f.commit(token, ['a']), { code: 'unconfirmed' })
  assert.deepEqual(await f.compare(token, 'a'), { before: 'old', after: 'new', formatOnly: false })
  await assert.rejects(f.commit(token, ['b']), { code: 'unconfirmed' })
  assert.equal((await f.commit(token, ['a'])).complete, true)
  await assert.rejects(f.commit(token, ['a']), { code: 'expired' })
  assert.equal(await f.read('a'), 'new')
  assert.equal(await f.read('b'), 'new')
  assert.deepEqual(await readdir(f.path('c')), [])
})

test('comparison explains metadata-only or encoding-only replacements', async t => {
  const f = await fixture(t)
  await writeFile(f.file('a'), '\uFEFFsame')
  const { id } = await f.save('same', 'same')
  const review = await f.review({ op: 'assign', id, workspaceIds: ['a'] })
  assert.equal(review.items[0].needsApproval, true)
  const comparison = await f.compare(review.token, 'a')
  assert.deepEqual(comparison, { before: 'same', after: 'same', formatOnly: true })
})

test('switch rule, edit shared document, delete, and restore exact first bytes and mode', async t => {
  const f = await fixture(t)
  const original = '\uFEFF中文\r\nno\ntrailing\r'
  await writeFile(f.file('a'), original, { mode: 0o640 })
  await chmod(f.file('a'), 0o640)
  const first = await f.save('one', 'one')
  await f.assign(first.id, 'a', 'b')
  const second = await f.save('copy', 'one')
  const swap = await f.review({ op: 'assign', id: second.id, workspaceIds: ['a'] })
  assert.equal(swap.items[0].kind, 'switchRule')
  await assert.rejects(f.commit(swap.token), { code: 'unconfirmed' })
  await f.confirm(swap)
  await f.save('copy', 'independent', second.id)
  assert.equal(await f.read('b'), 'one')
  assert.equal(await f.read('a'), 'independent')
  await f.assign(second.id, 'a', 'b')
  await f.save('copy', 'shared update', second.id)
  assert.equal(await f.read('a'), 'shared update')
  assert.equal(await f.read('b'), 'shared update')
  const uncheck = await f.assign(second.id, 'a')
  const archived = uncheck.results.find(r => r.id === 'b')
  assert.equal(archived.kind, 'archive')
  assert.equal(await readFile(archived.backup, 'utf8'), 'shared update')
  assert.deepEqual(await readdir(f.path('b')), [])
  const deletion = await f.review({ op: 'delete', id: second.id })
  assert.equal(deletion.items[0].kind, 'restore')
  assert.equal(deletion.items[0].needsApproval, true)
  await assert.rejects(f.commit(deletion.token), { code: 'unconfirmed' })
  assert.equal(await f.read('a'), 'shared update')
  const result = await f.confirm(deletion)
  assert.equal(await f.read('a'), original)
  assert.equal((await stat(f.file('a'))).mode & 0o777, 0o640)
  assert.deepEqual(result.catalog.documents.map(d => d.id), [first.id])
  assert.deepEqual(result.catalog.documents[0].workspaces, [])
})

test('an exact pre-existing match is never mistaken for a plugin-created file', async t => {
  const f = await fixture(t)
  await writeFile(f.file('a'), 'identical')
  await writeFile(f.file('b'), '')
  const { id } = await f.save('same', 'identical')
  const assigned = await f.assign(id, 'a', 'b')
  assert.equal(assigned.results[0].kind, 'adopt')
  await f.assign(id)
  assert.equal(await f.read('a'), 'identical')
  assert.equal(await f.read('b'), '')
})

test('manual changes before and after review cannot be silently overwritten', async t => {
  const f = await fixture(t)
  const { id } = await f.save('shared', 'first')
  await f.assign(id, 'a', 'b')
  await writeFile(f.file('a'), 'by hand')
  const review = await f.review({ op: 'save', id, name: 'shared', content: 'second' })
  assert.equal(review.items[0].changed, true)
  await assert.rejects(f.commit(review.token), { code: 'unconfirmed' })
  assert.equal(await f.read('b'), 'first')
  await f.compare(review.token, 'a')
  await writeFile(f.file('a'), 'another edit')
  const partial = await f.commit(review.token, ['a'])
  assert.equal(partial.complete, false)
  assert.equal(partial.results[0].error, 'changed')
  assert.equal(await f.read('a'), 'another edit')
  assert.equal(await f.read('b'), 'second')
  assert.equal(partial.catalog.documents[0].workspaces.find(w => w.workspaceId === 'a').outdated, true)
  const detach = await f.review({ op: 'assign', id, workspaceIds: ['b'] })
  assert.equal(detach.items.find(i => i.id === 'a').needsApproval, true)
  await assert.rejects(f.commit(detach.token), { code: 'unconfirmed' })
  assert.equal(await f.read('a'), 'another edit')
})

test('stale catalog revisions and a late change during deletion preserve conflicted links', async t => {
  const f = await fixture(t)
  const { id } = await f.save('first', 'old')
  const stale = await f.review({ op: 'delete', id })
  await f.assign(id, 'a', 'b')
  await assert.rejects(f.commit(stale.token), { code: 'stale' })
  const deletion = await f.review({ op: 'delete', id })
  await f.compare(deletion.token, 'a')
  await f.compare(deletion.token, 'b')
  await writeFile(f.file('b'), 'manual')
  const result = await f.commit(deletion.token, ['a', 'b'])
  assert.equal(result.complete, false)
  assert.equal(result.catalog.documents[0].id, id)
  assert.deepEqual(result.catalog.documents[0].workspaces.map(w => w.workspaceId), ['b'])
  assert.equal(await f.read('b'), 'manual')
  await assert.rejects(stat(f.file('a')), { code: 'ENOENT' })
})

test('catalog rechecks a late unlink conflict, isolates unavailable directories and clears resolved warnings', async t => {
  const f = await fixture(t)
  const { id } = await f.save('shared', 'managed')
  await f.assign(id, 'a', 'b')
  const row = (catalog, workspace) => catalog.documents[0].workspaces.find(w => w.workspaceId === workspace)
  const unlink = await f.review({ op: 'assign', id, workspaceIds: ['b'] })
  await f.compare(unlink.token, 'a')
  await writeFile(f.file('a'), 'private external content')
  const result = await f.commit(unlink.token, ['a'])
  assert.equal(result.complete, false)
  assert.equal(row(result.catalog, 'a').issue, 'changed')
  assert.equal(row(result.catalog, 'a').outdated, true)
  assert.equal(row(result.catalog, 'b').outdated, false)
  assert.doesNotMatch(JSON.stringify(result.catalog), /private external content/)
  const original = f.entries.get('b').path
  f.entries.get('b').path = f.path('missing')
  const refreshed = await f.catalog()
  assert.equal(row(refreshed, 'a').issue, 'changed')
  assert.equal(row(refreshed, 'b').issue, 'unavailable')
  assert.equal(row(refreshed, 'b').missing, false)
  assert.equal(await f.read('a'), 'private external content')
  f.entries.get('b').path = original
  await writeFile(f.file('a'), 'managed')
  const resolved = await f.catalog()
  assert.equal(row(resolved, 'a').outdated, false)
  assert.equal(row(resolved, 'b').issue, undefined)
  assert.equal(resolved.revision, refreshed.revision)
})

test('a failed first write never claims a new external file, even with matching bytes', async t => {
  for (const text of ['external', 'shared']) {
    const f = await fixture(t)
    const { id } = await f.save('first', 'shared')
    const review = await f.review({ op: 'assign', id, workspaceIds: ['a'] })
    const get = f.registry.get
    let calls = 0
    f.registry.get = key => {
      if (key === 'a' && ++calls === 2) writeFileSync(f.file('a'), text, { flag: 'wx', mode: 0o600 })
      return get(key)
    }
    const failed = await f.commit(review.token)
    f.registry.get = get
    assert.equal(failed.results[0].error, 'changed')
    assert.deepEqual(failed.catalog.documents[0].workspaces, [])
    const reopened = await createLibrary(f.home, f.registry)({ action: 'catalog' })
    assert.deepEqual(reopened.documents[0].workspaces, [])
    assert.deepEqual((await f.review({ op: 'assign', id, workspaceIds: [] })).items, [])
    await f.assign(id, 'a')
    await f.assign(id)
    assert.equal(await f.read('a'), text)
  }
})

test('re-registering a directory retains the first backup, including after a confirmed orphan removal', async t => {
  for (const forget of [false, true]) {
    const f = await fixture(t)
    const original = '\uFEFFfirst version\r\n'
    await writeFile(f.file('a'), original)
    await chmod(f.file('a'), 0o640)
    const { id } = await f.save('first', 'shared')
    await f.assign(id, 'a')
    const old = f.entries.get('a')
    f.entries.delete('a')
    if (forget) await f.assign(id)
    f.entries.set('replacement', { ...old, id: 'replacement', title: 'renamed' })
    const rejoin = await f.review({ op: 'assign', id, workspaceIds: ['replacement'] })
    assert.equal(rejoin.items.length, 1)
    assert.equal(rejoin.items[0].id, 'replacement')
    assert.equal(rejoin.items[0].needsApproval, true)
    await assert.rejects(f.commit(rejoin.token), { code: 'unconfirmed' })
    assert.equal((await f.confirm(rejoin)).complete, true)
    assert.equal((await f.assign(id)).complete, true)
    assert.equal(await f.read('a'), original)
    assert.equal((await stat(f.file('a'))).mode & 0o777, 0o640)
  }
})

test('a returning original registration invalidates a pending transfer, including a switch', async t => {
  const f = await fixture(t)
  const original = f.entries.get('a')
  const first = await f.save('First', 'one')
  const second = await f.save('Second', 'two')
  await f.assign(first.id, 'a')
  f.entries.delete('a')
  f.entries.set('new', { ...original, id: 'new' })
  const move = await f.review({ op: 'assign', id: second.id, workspaceIds: ['new'] })
  assert.equal(move.items[0].kind, 'reconnectSwitch')
  assert.equal(move.items[0].previous, 'First')
  await f.compare(move.token, 'new')
  f.entries.set('a', original)
  const refused = await f.commit(move.token, ['new'])
  assert.equal(refused.results[0].error, 'stale')
  assert.equal(await f.read('a'), 'one')
  assert.deepEqual(refused.catalog.documents.find(doc => doc.id === first.id).workspaces.map(w => w.workspaceId), ['a'])
  f.entries.delete('a')
  const done = await f.assign(second.id, 'new')
  assert.equal(done.complete, true)
  assert.equal(done.results[0].previous, 'First')
  assert.equal(await f.read('a'), 'two')
  await f.assign(second.id)
  await assert.rejects(stat(f.file('a')), { code: 'ENOENT' })
})

test('re-registration never transfers backups into a new directory at the same path', async t => {
  const f = await fixture(t)
  await writeFile(f.file('a'), 'old private file')
  const { id } = await f.save('sample', 'shared')
  await f.assign(id, 'a')
  f.entries.delete('a')
  await f.assign(id)
  const source = f.path('a'), archived = f.path('original-dir')
  assert.equal(await realpath(source), join(f.root, 'a'))
  assert.equal(archived, join(f.root, 'original-dir'))
  await assert.rejects(stat(archived), { code: 'ENOENT' })
  await rename(source, archived)
  await mkdir(source)
  await writeFile(f.file('a'), 'shared', { mode: 0o600 })
  f.entries.set('new', { id: 'new', title: 'New', path: source })
  await f.assign(id, 'new')
  await f.assign(id)
  assert.equal(await f.read('a'), 'shared')
  assert.equal(await readFile(join(archived, 'AGENTS.md'), 'utf8'), 'shared')
})

test('checkbox changes only affect toggled workspaces, even when another linked file was edited', async t => {
  const f = await fixture(t)
  await writeFile(f.file('b'), 'original B')
  const { id } = await f.save('sample', 'shared')
  await f.assign(id, 'a', 'b')
  await writeFile(f.file('a'), 'my version')
  const add = await f.review({ op: 'assign', id, workspaceIds: ['a', 'b', 'c'] })
  assert.deepEqual(add.items.map(item => item.id), ['c'])
  assert.equal((await f.commit(add.token)).complete, true)
  const drop = await f.review({ op: 'assign', id, workspaceIds: ['a', 'c'] })
  assert.deepEqual(drop.items.map(item => item.id), ['b'])
  assert.equal((await f.confirm(drop)).complete, true)
  assert.equal(await f.read('b'), 'original B')
  assert.equal(await f.read('a'), 'my version')
  assert.equal(await f.read('c'), 'shared')
  const save = await f.review({ op: 'save', id, name: 'sample', content: 'edited' })
  assert.equal(save.items.find(row => row.id === 'a').needsApproval, true)
  await assert.rejects(f.commit(save.token), { code: 'unconfirmed' })
})

test('an oversized workspace never blocks other changes or gets overwritten or removed', async t => {
  const f = await fixture(t)
  const { id } = await f.save('shared', 'one')
  await f.assign(id, 'a', 'b')
  const huge = 'x'.repeat(MAX_BYTES + 1)
  await writeFile(f.file('a'), huge)
  assert.equal((await f.assign(id, 'a', 'b', 'c')).complete, true)
  const save = await f.save('shared', 'two', id)
  assert.equal(save.complete, false)
  assert.equal(save.results.find(i => i.id === 'a').kind, 'largeKeep')
  assert.equal(await f.read('b'), 'two')
  assert.equal(await f.read('c'), 'two')
  const unlink = await f.review({ op: 'assign', id, workspaceIds: ['b', 'c'] })
  assert.equal(unlink.items[0].kind, 'largeForget')
  assert.equal(unlink.items[0].compareRequired, false)
  await assert.rejects(f.commit(unlink.token), { code: 'unconfirmed' })
  await writeFile(f.file('a'), 'two')
  const stale = await f.confirm(unlink)
  assert.equal(stale.results[0].error, 'stale')
  assert.equal(stale.catalog.documents[0].workspaces.length, 3)
  await writeFile(f.file('a'), huge)
  const deletion = await f.review({ op: 'delete', id })
  const deleted = await f.confirm(deletion)
  assert.equal(deleted.complete, true)
  assert.equal(deleted.catalog.documents.length, 0)
  assert.equal((await f.read('a')) === huge, true)
  await assert.rejects(stat(f.file('b')), { code: 'ENOENT' })
})

test('an oversized file at first selection or after review does not block the next workspace', async t => {
  const f = await fixture(t)
  const { id } = await f.save('sample', 'shared')
  const huge = 'x'.repeat(MAX_BYTES + 1)
  await writeFile(f.file('a'), huge)
  const selection = await f.review({ op: 'assign', id, workspaceIds: ['a', 'b', 'c'] })
  assert.equal(selection.items[0].kind, 'largeSkip')
  assert.equal(selection.items[0].needsApproval, false)
  const applied = await f.confirm(selection)
  assert.equal(applied.complete, false)
  assert.deepEqual(applied.catalog.documents[0].workspaces.map(w => w.workspaceId), ['b', 'c'])
  const review = await f.review({ op: 'save', id, name: 'sample', content: 'edited' })
  await writeFile(f.file('b'), huge)
  const partial = await f.confirm(review)
  assert.equal(partial.complete, false)
  assert.equal(partial.results[0].error, 'large')
  assert.equal(await f.read('c'), 'edited')
  for (const key of ['a', 'b']) assert.equal((await f.read(key)) === huge, true)
})

test('custom shared home is excluded from the picker, import and distribution, including aliases', async t => {
  const f = await fixture(t)
  await writeFile(f.file('a'), 'global only')
  const { id } = await f.save('project', 'project rules')
  const alias = f.path('shared-alias')
  await symlink(f.path('a'), alias)
  for (const shared of [alias, f.path('a')]) {
    const library = createLibrary(f.home, f.registry, shared)
    const catalog = await library({ action: 'catalog' })
    assert.deepEqual(catalog.workspaces.map(w => w.workspaceId), ['b', 'c'])
    await assert.rejects(library({ action: 'workspace', workspaceId: 'a' }), { code: 'unavailable' })
    const review = await library({ action: 'review', change: { op: 'assign', id, revision: catalog.revision, workspaceIds: ['a'] } })
    assert.equal(review.items[0].error, 'unavailable')
    await assert.rejects(library({ action: 'commit', token: review.token, approvals: ['a'] }), { code: 'invalid' })
    assert.equal(await f.read('a'), 'global only')
  }
})

test('partial sync reports the previous rule name for successful switches', async t => {
  const f = await fixture(t)
  const first = await f.save('Original rule', 'one')
  const second = await f.save('Second rule', 'two')
  await f.assign(first.id, 'a')
  await f.assign(second.id, 'b')
  f.entries.delete('b')
  const review = await f.review({ op: 'assign', id: second.id, workspaceIds: ['a', 'b', 'c'] })
  assert.deepEqual(review.items.map(item => item.id), ['a', 'c'])
  await writeFile(f.file('c'), 'late edit')
  const result = await f.confirm(review)
  assert.equal(result.complete, false)
  assert.equal(result.results.find(row => row.id === 'c').error, 'changed')
  assert.equal(await f.read('c'), 'late edit')
  const switched = result.results.find(item => item.id === 'a')
  assert.equal(switched.kind, 'switchRule')
  assert.equal(switched.previous, 'Original rule')
  assert.equal(await f.read('a'), 'two')
  assert.equal(await f.read('b'), 'two')
})

test('unregistered workspaces remain untouched and can be explicitly forgotten', async t => {
  const f = await fixture(t)
  await writeFile(f.file('a'), 'original-a')
  const { id } = await f.save('shared', 'v1')
  await f.assign(id, 'a', 'b')
  f.entries.delete('a')

  const save = await f.review({ op: 'save', id, name: 'shared', content: 'v2' })
  const orphanKeep = save.items.find(item => item.id === 'a')
  assert.equal(orphanKeep.kind, 'orphanKeep')
  assert.equal(orphanKeep.needsApproval, false)
  assert.equal(orphanKeep.compareRequired, false)
  const partial = await f.confirm(save)
  assert.equal(partial.complete, false)
  assert.equal(await f.library({ action: 'document', id }).then(doc => doc.content), 'v2')
  assert.equal(await f.read('a'), 'v1')
  assert.equal(await f.read('b'), 'v2')

  const unlink = await f.review({ op: 'assign', id, workspaceIds: ['b'] })
  const orphanForget = unlink.items.find(item => item.id === 'a')
  assert.equal(orphanForget.kind, 'orphanForget')
  assert.equal(orphanForget.needsApproval, true)
  assert.equal(orphanForget.compareRequired, false)
  await assert.rejects(f.commit(unlink.token), { code: 'unconfirmed' })
  const result = await f.confirm(unlink)
  assert.equal(result.complete, true)
  assert.deepEqual(result.catalog.documents[0].workspaces.map(item => item.workspaceId), ['b'])
  assert.equal(await f.read('a'), 'v1')

  f.entries.delete('b')
  const deletion = await f.review({ op: 'delete', id })
  assert.equal(deletion.items[0].kind, 'orphanForget')
  const deleted = await f.confirm(deletion)
  assert.equal(deleted.complete, true)
  assert.equal(deleted.catalog.documents.length, 0)
  assert.equal(await f.read('b'), 'v2')
})

test('unknown paths, special files, missing directories and moved registrations are rejected', async t => {
  const f = await fixture(t)
  const { id } = await f.save('first', 'valid')
  await f.assign(id, 'a')
  await writeFile(f.file('b'), 'private')
  await symlink(f.file('b'), f.file('c'))
  await assert.rejects(f.library({ action: 'workspace', workspaceId: 'c' }), { code: 'special' })
  await link(f.file('b'), join(f.root, 'other'))
  f.entries.set('a', { ...f.entries.get('a'), path: join(f.root, 'missing') })
  const bad = await f.review({ op: 'assign', id, workspaceIds: ['a', 'b', 'c', 'bogus'] })
  assert.deepEqual(bad.items.map(i => i.id), ['b', 'c', 'bogus'])
  assert.deepEqual(bad.items.map(i => i.error), ['special', 'special', 'unavailable'])
  const retry = await f.review({ op: 'assign', id, workspaceIds: ['a'] })
  assert.equal(retry.items[0].kind, 'unavailableKeep')
  await assert.rejects(f.commit(bad.token), { code: 'invalid' })
  await mkdir(f.path('moved'))
  f.entries.get('a').path = f.path('moved')
  const forget = await f.review({ op: 'delete', id })
  assert.equal(forget.items[0].kind, 'unavailableForget')
  assert.equal(forget.items[0].compareRequired, false)
  await assert.rejects(f.commit(forget.token), { code: 'unconfirmed' })
  await f.confirm(forget)
  assert.equal(await f.read('a'), 'valid')
  assert.equal(await f.read('b'), 'private')
  assert.deepEqual(await readdir(f.path('moved')), [])
})

test('directory identity and backups are checked again instead of trusting browser-supplied paths', async t => {
  const f = await fixture(t)
  await writeFile(f.file('a'), 'before')
  const { id } = await f.save('A', 'after')
  const approved = await f.assign(id, 'a')
  const backup = approved.results[0].backup
  assert.equal((await stat(backup)).mode & 0o777, 0o600)
  await writeFile(backup, 'corrupted')
  const blocked = await f.review({ op: 'delete', id })
  assert.equal(blocked.items[0].error, 'damaged')
  await assert.rejects(f.commit(blocked.token), { code: 'invalid' })
  assert.equal(await f.read('a'), 'after')
  f.entries.set('home', { id: 'home', title: 'private', path: f.home })
  await assert.rejects(f.library({ action: 'workspace', workspaceId: 'home' }), { code: 'unavailable' })
  await assert.rejects(f.library({ action: 'workspace', workspaceId: 'b', path: f.file('a') }), { code: 'invalid' })
})

test('route validates names, bounded text, extra fields and confirmation tokens', async t => {
  const f = await fixture(t)
  const send = payload => f.route.fetch(new Request('http://localhost' + f.route.path, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload),
  }))
  const card = await send({ action: 'catalog' })
  assert.equal(card.headers.get('cache-control'), 'no-store')
  assert.equal((await card.json()).revision, null)
  const change = { op: 'save', revision: null, name: 'Test', id: null, content: 'Text' }
  for (const bad of [{ name: '  ' }, { name: 'x'.repeat(81) }, { content: '\0' }, { content: ' ' }, { path: 'somewhere' }]) {
    assert.equal((await send({ action: 'review', change: { ...change, ...bad } })).status, 400)
  }
  assert.equal((await send({ action: 'review', change: { ...change, content: 'a'.repeat(MAX_BYTES + 1) } })).status, 413)
  assert.equal((await send({ action: 'commit', token: 'bogus', approvals: [] })).status, 409)
  await assert.rejects(stat(f.home), { code: 'ENOENT' })
  const { token } = await (await send({ action: 'review', change })).json()
  const result = await (await send({ action: 'commit', token, approvals: [] })).json()
  assert.equal(result.complete, true)
  assert.equal((await send({ action: 'document', id: result.id })).status, 200)
  await assert.rejects(f.save('Test', 'duplicate'), { code: 'duplicate' })
})

test('native loader uses only selected workspaces and leaves the global layer independent', { skip: !process.env.DSH_INSTALL_DIR }, async t => {
  const f = await fixture(t)
  const require = createRequire(join(process.env.DSH_INSTALL_DIR, 'package.json'))
  const { loadBaselineInstructions } = require('@deepseek-ai/dsh-agent-instructions')
  const shared = join(f.root, 'agents')
  await mkdir(shared)
  await createRulesStore(f.home).save({ revision: null, content: 'GLOBAL_ONLY' })
  const { id } = await f.save('A', 'LIBRARY_SELECTED')
  await f.assign(id, 'a', 'b')
  const load = async id => (await loadBaselineInstructions({ cwd: f.path(id), projectRoot: f.path(id),
    dshHome: f.home, agentsHome: shared, maxBytes: 65536 })).text
  for (const workspace of ['a', 'b']) assert.match(await load(workspace), /GLOBAL_ONLY[\s\S]*LIBRARY_SELECTED/)
  assert.doesNotMatch(await load('c'), /LIBRARY_SELECTED/)
  await f.assign(id, 'b')
  assert.doesNotMatch(await load('a'), /LIBRARY_SELECTED/)
  assert.match(await load('b'), /LIBRARY_SELECTED/)
  assert.equal(await readFile(join(f.home, 'AGENTS.md'), 'utf8'), 'GLOBAL_ONLY')
})

test('a restored registration invalidates an orphan-only unlink without touching its files', async t => {
  const f = await fixture(t)
  const { id } = await f.save('shared', 'managed')
  await f.assign(id, 'a')
  const originalRegistration = f.entries.get('a')
  f.entries.delete('a')
  const review = await f.review({ op: 'assign', id, workspaceIds: [] })
  assert.equal(review.items[0].kind, 'orphanForget')
  f.entries.set('a', originalRegistration)
  const result = await f.commit(review.token, ['a'])
  assert.equal(result.complete, false)
  assert.equal(result.results[0].error, 'stale')
  assert.equal(result.catalog.documents[0].workspaces.length, 1)
  assert.equal(await f.read('a'), 'managed')
  for (const change of [null, [], 1]) await assert.rejects(f.library({ action: 'review', change }), { code: 'invalid' })
})

test('missing and rebuilt registered directories have a metadata-only exit with recovery rechecks', async t => {
  const f = await fixture(t)
  const { id } = await f.save('shared', 'v1')
  await f.assign(id, 'a', 'b')
  const original = f.path('a')
  const archived = join(f.root, 'archived-a')
  assert.equal(await realpath(original), join(f.root, 'a'))
  assert.equal(archived, join(f.root, 'archived-a'))
  await assert.rejects(stat(archived), { code: 'ENOENT' })
  await rename(original, archived)
  const partial = await f.save('shared', 'v2', id)
  assert.equal(partial.complete, false)
  assert.equal(partial.results[0].kind, 'unavailableKeep')
  assert.equal(await readFile(join(archived, 'AGENTS.md'), 'utf8'), 'v1')
  assert.equal(await f.read('b'), 'v2')
  const unlink = await f.review({ op: 'assign', id, workspaceIds: ['b'] })
  assert.equal(unlink.items[0].kind, 'unavailableForget')
  await assert.rejects(f.compare(unlink.token, 'a'), { code: 'invalid' })
  await assert.rejects(f.commit(unlink.token), { code: 'unconfirmed' })
  assert.equal(await realpath(archived), archived)
  await assert.rejects(stat(original), { code: 'ENOENT' })
  assert.equal(original, join(f.root, 'a'))
  await rename(archived, original)
  const recovered = await f.commit(unlink.token, ['a'])
  assert.equal(recovered.complete, false)
  assert.equal(recovered.results[0].error, 'stale')
  assert.equal(recovered.catalog.documents[0].workspaces.length, 2)
  assert.equal(await f.read('a'), 'v1')
  assert.equal(await realpath(original), original)
  await assert.rejects(stat(archived), { code: 'ENOENT' })
  assert.equal(archived, join(f.root, 'archived-a'))
  await rename(original, archived)
  await mkdir(original)
  const replacement = Buffer.from([0, 255, 1])
  await writeFile(f.file('a'), replacement)
  const deletion = await f.review({ op: 'delete', id })
  assert.equal(deletion.items[0].kind, 'unavailableForget')
  assert.equal(deletion.items[0].reason, 'moved')
  const deleted = await f.confirm(deletion)
  assert.equal(deleted.complete, true)
  assert.equal(deleted.catalog.documents.length, 0)
  assert.deepEqual(await readFile(f.file('a')), replacement)
  assert.equal(await readFile(join(archived, 'AGENTS.md'), 'utf8'), 'v1')
})

// Reconstruct the exact journal between the project write and index update
// from an isolated real assignment, including its content-addressed backup.
async function pendingAttachment(f) {
  const original = '\uFEFFbefore\r\n'
  await writeFile(f.file('a'), original)
  const { id } = await f.save('shared', 'managed')
  const { catalog } = await f.assign(id, 'a')
  const index = join(catalog.folder, 'catalog.json')
  const data = JSON.parse(await readFile(index, 'utf8'))
  const link = data.links.pop()
  const { root, directory } = link
  data.pending = { id: 'a', link, before: { root, directory, ...link.original }, after: { root, directory, ...link.applied } }
  const journal = JSON.stringify(data)
  await writeFile(index, journal)
  return { original, id, index, journal, link }
}

test('first-write journal only recognizes the published file, not an identical replacement', async t => {
  const f = await fixture(t)
  const { id, index, journal } = await pendingAttachment(f)
  const data = JSON.parse(journal)
  const file = await stat(f.file('a'))
  data.pending.identity = `${file.dev}:${file.ino}`
  await writeFile(index, JSON.stringify(data))
  assert.equal((await f.catalog()).documents[0].workspaces.length, 1)
  const archived = f.path('old-file')
  assert.equal(await realpath(f.file('a')), join(f.root, 'a', 'AGENTS.md'))
  assert.equal(archived, join(f.root, 'old-file'))
  await assert.rejects(stat(archived), { code: 'ENOENT' })
  await rename(f.file('a'), archived)
  await writeFile(f.file('a'), 'managed', { mode: file.mode & 0o777 })
  assert.deepEqual((await f.catalog()).documents[0].workspaces, [])
  const fresh = await f.review({ op: 'assign', id, workspaceIds: ['a'] })
  assert.equal(fresh.items[0].kind, 'adopt')
  await f.confirm(fresh)
  await f.assign(id)
  assert.equal(await f.read('a'), 'managed')
})

test('an offline first-write journal can reconnect the exact file after an unrelated save', async t => {
  const f = await fixture(t)
  const { id, index, journal, original } = await pendingAttachment(f)
  const data = JSON.parse(journal)
  const file = await stat(f.file('a'))
  data.pending.identity = `${file.dev}:${file.ino}`
  await writeFile(index, JSON.stringify(data))
  const entry = f.entries.get('a')
  f.entries.delete('a')
  assert.deepEqual((await f.catalog()).documents[0].workspaces, [])
  await f.save('other', 'other rules')
  f.entries.set('replacement', { ...entry, id: 'replacement' })
  const transfer = await f.review({ op: 'assign', id, workspaceIds: ['replacement'] })
  assert.equal(transfer.items[0].kind, 'reconnect')
  await f.confirm(transfer)
  await f.assign(id)
  assert.equal(await f.read('a'), original)
})

test('a third version after interruption stays readable, protected and restorable across unrelated saves', async t => {
  const f = await fixture(t)
  const { id, index, journal, original } = await pendingAttachment(f)
  await writeFile(f.file('a'), 'edited externally')
  const catalog = await f.catalog()
  const row = catalog.documents[0].workspaces[0]
  assert.equal(row.interrupted, true)
  assert.equal(row.outdated, true)
  const doc = await f.library({ action: 'document', id })
  assert.equal(doc.revision, catalog.revision)
  assert.equal(doc.content, 'managed')
  assert.equal(await readFile(index, 'utf8'), journal)
  await f.save('other', 'unrelated')
  const retry = await f.review({ op: 'assign', id, workspaceIds: ['a'] })
  assert.equal(retry.items[0].changed, true)
  await assert.rejects(f.commit(retry.token, ['a']), { code: 'unconfirmed' })
  assert.equal((await f.compare(retry.token, 'a')).before, 'edited externally')
  await assert.rejects(f.commit(retry.token), { code: 'unconfirmed' })
  assert.equal(await f.read('a'), 'edited externally')
  const applied = await f.commit(retry.token, ['a'])
  assert.equal(applied.catalog.documents.find(d => d.id === id).workspaces[0].outdated, false)
  assert.equal(await readFile(applied.results[0].backup, 'utf8'), 'edited externally')
  await f.assign(id)
  assert.equal(await f.read('a'), original)
})

test('recovery invalidates stale reviews when a journal changes interpretation without index changes', async t => {
  const f = await fixture(t)
  const { id, original, journal, index } = await pendingAttachment(f)
  const applied = await f.catalog()
  assert.equal(applied.documents[0].workspaces.length, 1)
  await writeFile(f.file('a'), original)
  const notApplied = await f.catalog()
  assert.equal(notApplied.documents[0].workspaces.length, 0)
  assert.notEqual(applied.revision, notApplied.revision)
  const deletion = await f.review({ op: 'delete', id })
  await writeFile(f.file('a'), 'managed')
  await assert.rejects(f.commit(deletion.token), { code: 'stale' })
  assert.equal(await readFile(index, 'utf8'), journal)
  assert.equal(await f.read('a'), 'managed')
})

test('missing pending workspace is isolated and can only be forgotten with confirmation', async t => {
  const f = await fixture(t)
  const { id } = await pendingAttachment(f)
  f.entries.delete('a')
  const doc = (await f.catalog()).documents[0]
  assert.equal(doc.workspaces[0].missing, true)
  const deletion = await f.review({ op: 'delete', id })
  assert.equal(deletion.items[0].kind, 'orphanForget')
  await assert.rejects(f.commit(deletion.token), { code: 'unconfirmed' })
  await f.confirm(deletion)
  assert.equal(await f.read('a'), 'managed')
})

test('interrupted unlink preserves the previous owner until a new comparison and confirmation', async t => {
  const f = await fixture(t)
  const { id, original, index, journal, link } = await pendingAttachment(f)
  const data = JSON.parse(journal)
  data.links.push(link)
  const { before, after } = data.pending
  data.pending = { id: 'a', before: after, after: before, link: null }
  await writeFile(index, JSON.stringify(data))
  await writeFile(f.file('a'), 'manual')
  const review = await f.review({ op: 'assign', id, workspaceIds: [] })
  assert.equal(review.items[0].changed, true)
  assert.equal((await f.compare(review.token, 'a')).before, 'manual')
  await assert.rejects(f.commit(review.token), { code: 'unconfirmed' })
  await f.commit(review.token, ['a'])
  assert.equal(await f.read('a'), original)
})

test('dead writer lock is recovered once under contention, live and unknown owners stay protected', { skip: process.platform !== 'linux' }, async t => {
  const f = await fixture(t)
  const { catalog } = await f.save('first', 'v1')
  const lock = join(catalog.folder, 'writing.lock')
  const change = name => f.review({ op: 'save', name, id: null, content: 'v2' })
  const first = await change('second')
  for (const owner of [String(process.pid), 'bad pid', '']) {
    await writeFile(lock, owner, { mode: 0o600 })
    await assert.rejects(f.commit(first.token), { code: 'busy' })
    assert.equal(await readFile(lock, 'utf8'), owner)
  }
  const second = await change('third')
  const { spawnSync } = await import('node:child_process')
  const exited = spawnSync(process.execPath, ['-e', 'process.exit(0)'], { timeout: 3000 })
  assert.equal(exited.status, 0)
  await writeFile(lock, String(exited.pid))
  const results = await Promise.allSettled([f.commit(first.token), f.commit(second.token)])
  assert.equal(results.filter(r => r.status === 'fulfilled').length, 1)
  assert.ok(['busy', 'stale'].includes(results.find(r => r.status === 'rejected').reason.code))
  assert.equal((await f.catalog()).documents.length, 2)
  await assert.rejects(stat(lock), { code: 'ENOENT' })
})

test('symlinked DSH_HOME works while symlinked repository directory is rejected', async t => {
  const dir = await mkdtempDisposable(join(tmpdir(), 'lgi-symlink-home-'))
  t.after(() => dir.remove())
  const root = await realpath(dir.path)
  const realHome = join(root, 'real-home')
  const linkHome = join(root, 'link-home')
  const workspaceDir = join(root, 'ws')
  await mkdir(realHome, { mode: 0o700 })
  await symlink(realHome, linkHome)
  await mkdir(workspaceDir)
  const entries = new Map([['w', { id: 'w', title: 'W', path: workspaceDir }]])
  const registry = { get: id => entries.get(id), list: () => [...entries.values()] }
  const library = createLibrary(linkHome, registry)

  const initial = await library({ action: 'catalog' })
  assert.deepEqual(initial.documents, [])
  const review = await library({ action: 'review', change: { op: 'save', id: null, revision: initial.revision, name: 'Rule', content: 'body' } })
  const saved = await library({ action: 'commit', token: review.token, approvals: [] })
  assert.equal(saved.complete, true)
  assert.equal(saved.catalog.documents.length, 1)
  // No temp lock files remain after commit.
  const entriesAfter = await readdir(join(realHome, 'local-global-instructions'))
  assert.equal(entriesAfter.some(name => name.startsWith('writing.')), false)

  // A symlinked repository folder itself is still rejected with privateDir (403).
  const badHome = join(root, 'bad-home')
  const externalDir = join(root, 'external-repo')
  await mkdir(badHome, { mode: 0o700 })
  await mkdir(externalDir, { mode: 0o700 })
  await symlink(externalDir, join(badHome, 'local-global-instructions'))
  const badLibrary = createLibrary(badHome, registry)
  await assert.rejects(badLibrary({ action: 'catalog' }), { code: 'privateDir', status: 403 })
})

test('catalog.json with non-0600 mode still persists and normalizes mode back to 0600', async t => {
  const f = await fixture(t)
  const { catalog } = await f.save('First', 'v1')
  const indexPath = join(catalog.folder, 'catalog.json')
  await chmod(indexPath, 0o640)
  const second = await f.save('Second', 'v2')
  assert.equal(second.catalog.documents.length, 2)
  assert.equal((await stat(indexPath)).mode & 0o777, 0o600)
})

test('hardlinked dead writer lock recovers cleanly instead of failing with special', { skip: process.platform !== 'linux' }, async t => {
  const f = await fixture(t)
  const { catalog } = await f.save('First', 'v1')
  const lock = join(catalog.folder, 'writing.lock')
  const tmp = join(catalog.folder, 'writing.dangling.tmp')
  const { spawnSync } = await import('node:child_process')
  const exited = spawnSync(process.execPath, ['-e', 'process.exit(0)'], { timeout: 3000 })
  assert.equal(exited.status, 0)
  await writeFile(tmp, String(exited.pid), { mode: 0o600 })
  await link(tmp, lock)
  // writing.lock has nlink === 2; recoverLock should still reclaim it.
  const next = await f.save('Second', 'v2')
  assert.equal(next.catalog.documents.length, 2)
  await assert.rejects(stat(lock), { code: 'ENOENT' })
})

test('regular file at repository path returns privateDir (403) and missing workspace returns unavailable (409)', async t => {
  const dir = await mkdtempDisposable(join(tmpdir(), 'lgi-err-map-'))
  t.after(() => dir.remove())
  const root = await realpath(dir.path)
  const home = join(root, 'home')
  await mkdir(home, { mode: 0o700 })
  await writeFile(join(home, 'local-global-instructions'), 'not-a-dir', { mode: 0o600 })
  const entries = new Map([['gone', { id: 'gone', title: 'Gone', path: join(root, 'missing-ws') }]])
  const registry = { get: id => entries.get(id), list: () => [...entries.values()] }
  const library = createLibrary(home, registry)
  const route = rulesRoute(createRulesStore(home), library)
  const post = body => route.fetch(new Request(`http://localhost${route.path}`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
  }))
  const missingRes = await post({ action: 'workspace', workspaceId: 'gone' })
  assert.equal(missingRes.status, 409)
  assert.deepEqual(await missingRes.json(), { error: 'unavailable' })
  const blockedRes = await post({ action: 'catalog' })
  assert.equal(blockedRes.status, 403)
  assert.deepEqual(await blockedRes.json(), { error: 'privateDir' })
})

test('duplicate directory targets in one assign batch are rejected and formatOnly is false when file is absent', async t => {
  const f = await fixture(t)
  // Two workspace IDs pointing at the same physical directory.
  f.entries.set('a-dup', { id: 'a-dup', title: 'Dup A', path: f.path('a') })
  await writeFile(f.file('a'), 'same\n')
  const { id } = await f.save('Shared', 'same\n')
  const rev = await f.review({ op: 'assign', id, workspaceIds: ['a', 'a-dup'] })
  assert.equal(rev.items.find(i => i.id === 'a').kind, 'adopt')
  assert.equal(rev.items.find(i => i.id === 'a-dup').error, 'moved')

  // Restore originally empty file after external deletion -> formatOnly must be false.
  await writeFile(f.file('b'), '')
  await f.assign(id, 'b')
  const { unlink } = await import('node:fs/promises')
  await unlink(f.file('b'))
  const unlinkReview = await f.review({ op: 'assign', id, workspaceIds: [] })
  const cmp = await f.compare(unlinkReview.token, 'b')
  assert.equal(cmp.before, null)
  assert.equal(cmp.after, '')
  assert.equal(cmp.formatOnly, false)
})

test('an interrupted first catalog remains read-only on reopen and accepts a later commit', {
  skip: process.platform !== 'linux',
}, async t => {
  const f = await fixture(t)
  const folder = join(f.home, 'local-global-instructions')
  const child = spawnSync(process.execPath, ['--input-type=module', '-e', `
    import fs from 'node:fs/promises'
    import { syncBuiltinESMExports } from 'node:module'
    const publish = fs.link
    fs.link = async (from, to) => {
      await publish(from, to)
      if (to === process.argv[1] + '/local-global-instructions/catalog.json') process.exit(73)
    }
    syncBuiltinESMExports()
    const { createLibrary } = await import(process.argv[2])
    const library = createLibrary(process.argv[1], { get: () => undefined, list: () => [] })
    const catalog = await library({ action: 'catalog' })
    const review = await library({ action: 'review', change: {
      op: 'save', id: null, name: 'Interrupted', content: 'first', revision: catalog.revision,
    } })
    await library({ action: 'commit', token: review.token, approvals: [] })
  `, f.home, new URL('../library.js', import.meta.url).href], { encoding: 'utf8', timeout: 5000 })
  assert.equal(child.status, 73, child.stderr)
  const files = await readdir(folder)
  const restarted = createLibrary(f.home, f.registry)
  const catalog = await restarted({ action: 'catalog' })
  assert.deepEqual(catalog.documents.map(doc => doc.name), ['Interrupted'])
  assert.deepEqual(await readdir(folder), files)
  const review = await restarted({ action: 'review', change: {
    op: 'save', id: null, name: 'Next', content: 'second', revision: catalog.revision,
  } })
  const result = await restarted({ action: 'commit', token: review.token, approvals: [] })
  assert.equal(result.complete, true)
  assert.equal(result.catalog.documents.length, 2)
  assert.ok((await readdir(folder)).every(file => !/\.(tmp|staging)$/.test(file) && file !== 'writing.lock'))
})

test('an interrupted first distribution keeps its original-absence provenance when unlinked', {
  skip: process.platform !== 'linux',
}, async t => {
  const f = await fixture(t)
  const { id } = await f.save('Shared', 'distributed')
  const child = spawnSync(process.execPath, ['--input-type=module', '-e', `
    import fs from 'node:fs/promises'
    import { syncBuiltinESMExports } from 'node:module'
    const publish = fs.link
    fs.link = async (from, to) => {
      await publish(from, to)
      if (to === process.argv[3] + '/AGENTS.md') process.exit(73)
    }
    syncBuiltinESMExports()
    const { createLibrary } = await import(process.argv[2])
    const workspace = { id: 'a', title: 'A', path: process.argv[3] }
    const library = createLibrary(process.argv[1], {
      get: id => id === 'a' ? workspace : undefined, list: () => [workspace],
    })
    const catalog = await library({ action: 'catalog' })
    const review = await library({ action: 'review', change: {
      op: 'assign', id: process.argv[4], workspaceIds: ['a'], revision: catalog.revision,
    } })
    await library({ action: 'commit', token: review.token, approvals: [] })
  `, f.home, new URL('../library.js', import.meta.url).href, f.path('a'), id], { encoding: 'utf8', timeout: 5000 })
  assert.equal(child.status, 73, child.stderr)
  const files = await readdir(f.path('a'))
  const catalog = await f.catalog()
  assert.equal(catalog.documents[0].workspaces[0].workspaceId, 'a')
  assert.deepEqual(await readdir(f.path('a')), files)
  const review = await f.review({ op: 'assign', id, workspaceIds: [] })
  assert.equal(review.items[0].kind, 'archive')
  const result = await f.confirm(review)
  assert.equal(result.complete, true)
  await assert.rejects(stat(f.file('a')), { code: 'ENOENT' })
  assert.deepEqual(await readdir(f.path('a')), [])
})

test('catalog reports read-only session load state, missing .git, and >64 KiB budget hints safely', async t => {
  const f = await fixture(t)
  await mkdir(join(f.path('a'), '.git'))
  // Workspace b intentionally has no .git marker.
  const sha1 = text => createHash('sha1').update(text).digest('hex')
  const sessions = new Map()
  const persistence = {
    async open(id, mode) {
      assert.equal(mode, 'read')
      const rec = sessions.get(id)
      if (!rec) throw new Error('missing session')
      if (rec.fail) throw new Error('corrupt session')
      return {
        header: rec.header,
        async read(offset = 0, length = 40) {
          return { events: rec.events.slice(offset, offset + length) }
        },
        async close() {},
      }
    },
  }
  const lib = createLibrary(f.home, f.registry, undefined, () => persistence)
  const saveAndAssign = async (name, content, ids) => {
    const cat = await lib({ action: 'catalog' })
    const rev = await lib({ action: 'review', change: { op: 'save', id: null, name, content, revision: cat.revision } })
    const saved = await lib({ action: 'commit', token: rev.token, approvals: [] })
    const assignRev = await lib({ action: 'review', change: { op: 'assign', id: saved.id, workspaceIds: ids, revision: saved.catalog.revision } })
    return (await lib({ action: 'commit', token: assignRev.token, approvals: [] })).id
  }

  const text = 'RULE_CONTENT_V1\n'
  const id = await saveAndAssign('ProbeDoc', text, ['a', 'b'])

  // 1. No sessions yet -> noSession, and b has noGit while a does not.
  f.entries.get('a').sessionIds = []
  f.entries.get('b').sessionIds = []
  let cat = await lib({ action: 'catalog' })
  let links = cat.documents.find(d => d.id === id).workspaces
  assert.equal(links.find(w => w.workspaceId === 'a').loadState, 'noSession')
  assert.equal(links.find(w => w.workspaceId === 'a').noGit, undefined)
  assert.equal(links.find(w => w.workspaceId === 'b').loadState, 'noSession')
  assert.equal(links.find(w => w.workspaceId === 'b').noGit, true)

  // 2. Skip empty/broken latest sessions and detect loaded match from tail delta.
  sessions.set('s-broken', { fail: true })
  sessions.set('s-empty', { header: { cwd: f.path('a'), createdAt: Date.now() }, events: [{ type: 'session/meta' }] })
  const filler = Array.from({ length: 45 }, (_, i) => ({ type: 'assistant/message', seq: i + 2 }))
  sessions.set('s-loaded', {
    header: { cwd: f.path('a'), createdAt: Date.now() - 5000 },
    events: [
      { type: 'user/message', data: { source: { kind: 'agent-instructions', baseline: true, baselineIdentity: JSON.stringify({ projectRoot: '.' }), changes: [{ action: 'set', scope: '.\u0000AGENTS.md', path: 'AGENTS.md', digest: sha1('old') }] } } },
      ...filler,
      { type: 'user/message', data: { source: { kind: 'agent-instructions', changes: [{ action: 'replace', scope: '.\u0000AGENTS.md', path: 'AGENTS.md', digest: sha1(text) }] } } },
    ],
  })
  // Workspace b has a chat/minimal-like session with user/assistant traffic but zero agent-instructions events.
  // Set createdAt AFTER file mtime so the file already existed when this session started.
  sessions.set('s-chat-preset', {
    header: { cwd: f.path('b'), createdAt: Date.now() + 5000 },
    events: [
      { type: 'user/message', data: { source: { kind: 'user' } } },
      { type: 'assistant/message', data: {} },
    ],
  })
  f.entries.get('a').sessionIds = ['s-broken', 's-empty', 's-loaded']
  f.entries.get('b').sessionIds = ['s-chat-preset']
  cat = await lib({ action: 'catalog' })
  links = cat.documents.find(d => d.id === id).workspaces
  assert.equal(links.find(w => w.workspaceId === 'a').loadState, 'loaded')
  assert.equal(links.find(w => w.workspaceId === 'b').loadState, 'notLoaded')

  // 3. Updating document beyond 64 KiB marks stale + oversizedBudget.
  const big = 'H\n' + 'x'.repeat(70000) + '\n'
  const revBig = await lib({ action: 'review', change: { op: 'save', id, name: 'ProbeDoc', content: big, revision: cat.revision } })
  await lib({ action: 'commit', token: revBig.token, approvals: [] })
  cat = await lib({ action: 'catalog' })
  const aAfter = cat.documents.find(d => d.id === id).workspaces.find(w => w.workspaceId === 'a')
  assert.equal(aAfter.loadState, 'stale')
  assert.equal(aAfter.oversizedBudget, true)
})

test('session probe handles monorepo subdirs, symlinked cwd, archived sessions, late baselines, stat eventCount and parent .git', async t => {
  const f = await fixture(t)
  const sha1 = text => createHash('sha1').update(text).digest('hex')
  // Build monorepo/packages/app where .git lives in monorepo/
  const monoRoot = join(f.root, 'monorepo')
  const appDir = join(monoRoot, 'packages', 'app')
  await mkdir(join(monoRoot, '.git'), { recursive: true })
  await mkdir(appDir, { recursive: true })
  // Symlink pointing to appDir, simulating header.cwd preserving symlink while workspace.path is canonical.
  const appLink = join(f.root, 'app-link')
  await symlink(appDir, appLink)
  // Dangling .git symlink in workspace b should still report noGit.
  await symlink(join(f.root, 'nonexistent-git'), join(f.path('b'), '.git'))

  const realApp = await realpath(appDir)
  f.entries.set('app', { id: 'app', title: 'App', path: realApp, sessionIds: [] })
  const archivedSessionIds = ['s-archived']
  const registry = {
    get: id => f.entries.get(id),
    list: () => [...f.entries.values()],
    archivedSessionIds,
  }
  const sessions = new Map()
  let statCalls = 0
  const persistence = {
    async stat(id) {
      statCalls++
      const rec = sessions.get(id)
      return rec ? { header: rec.header, eventCount: rec.events.length } : undefined
    },
    async open(id, mode) {
      assert.equal(mode, 'read')
      const rec = sessions.get(id)
      if (!rec) throw new Error('missing')
      return {
        header: rec.header,
        async read(offset = 0, length = 40) {
          return { events: rec.events.slice(offset, offset + length) }
        },
        async close() {},
      }
    },
  }
  const lib = createLibrary(f.home, registry, undefined, () => persistence)
  const cat0 = await lib({ action: 'catalog' })
  const text = 'MONOREPO_RULE_V1\n'
  const revSave = await lib({ action: 'review', change: { op: 'save', id: null, name: 'Mono', content: text, revision: cat0.revision } })
  const saved = await lib({ action: 'commit', token: revSave.token, approvals: [] })
  const revAssign = await lib({ action: 'review', change: { op: 'assign', id: saved.id, workspaceIds: ['app', 'a', 'b'], revision: saved.catalog.revision } })
  const assigned = await lib({ action: 'commit', token: revAssign.token, approvals: [] })

  // 1. Archived session at head is skipped; monorepo baselineIdentity survives a later delta in head, and symlink cwd matches.
  sessions.set('s-archived', {
    header: { cwd: realApp, createdAt: Date.now() - 20000 },
    events: [{ type: 'request/header' }, { type: 'assistant/message' }],
  })
  sessions.set('s-mono-active', {
    header: { cwd: appLink, createdAt: Date.now() - 10000 },
    events: [
      { type: 'user/message', data: { source: { kind: 'agent-instructions', baseline: true, baselineIdentity: JSON.stringify({ projectRoot: '../..' }), changes: [{ action: 'set', scope: 'packages/app\u0000AGENTS.md', path: 'packages/app/AGENTS.md', digest: sha1(text) }] } } },
      // Follow-up delta without baselineIdentity must not clobber baselineIdentity.
      { type: 'user/message', data: { source: { kind: 'agent-instructions', changes: [{ action: 'set', scope: 'packages/app/sub\u0000AGENTS.md', path: 'packages/app/sub/AGENTS.md', digest: sha1('sub') }] } } },
    ],
  })
  f.entries.get('app').sessionIds = ['s-archived', 's-mono-active']

  // 2. Session with 45 prior events before late baseline after rule creation -> loaded (not falsely notLoaded).
  const filler = Array.from({ length: 45 }, (_, i) => ({ type: i === 0 ? 'request/header' : 'assistant/message' }))
  sessions.set('s-late-baseline', {
    header: { cwd: f.path('a'), createdAt: Date.now() - 10000 },
    events: [
      ...filler,
      { type: 'user/message', data: { source: { kind: 'agent-instructions', baseline: true, baselineIdentity: JSON.stringify({ projectRoot: '.' }), changes: [{ action: 'set', scope: '.\u0000AGENTS.md', path: 'AGENTS.md', digest: sha1(text) }] } } },
    ],
  })
  f.entries.get('a').sessionIds = ['s-late-baseline']

  // 3. Session created BEFORE rules were assigned (has activity, no instructions yet, file mtime >= createdAt) -> stale, not notLoaded.
  sessions.set('s-before-assign', {
    header: { cwd: f.path('b'), createdAt: Date.now() - 60000 },
    events: [{ type: 'request/header' }, { type: 'assistant/attempt' }],
  })
  f.entries.get('b').sessionIds = ['s-before-assign']

  const cat = await lib({ action: 'catalog' })
  const links = cat.documents.find(d => d.id === assigned.id).workspaces
  const appLinkRow = links.find(w => w.workspaceId === 'app')
  const aRow = links.find(w => w.workspaceId === 'a')
  const bRow = links.find(w => w.workspaceId === 'b')
  assert.equal(appLinkRow.loadState, 'loaded')
  assert.equal(appLinkRow.noGit, undefined, 'parent monorepo .git should be recognized')
  assert.equal(aRow.loadState, 'loaded')
  assert.equal(bRow.loadState, 'stale')
  assert.equal(bRow.noGit, true, 'dangling .git symlink must not count as a git marker')
  assert.ok(statCalls >= 3, 'should use persistence.stat when available')

  // 4. Tail scan must not stop early on a user-global ~/.dsh/AGENTS.md change before finding project AGENTS.md.
  const middleEvents = Array.from({ length: 600 }, () => ({ type: 'assistant/message' }))
  const tailEvents = Array.from({ length: 520 }, () => ({ type: 'assistant/message' }))
  sessions.set('s-global-delta', {
    header: { cwd: f.path('a'), createdAt: Date.now() - 10000 },
    events: [
      { type: 'user/message', data: { source: { kind: 'agent-instructions', baseline: true, baselineIdentity: JSON.stringify({ projectRoot: '.' }), changes: [{ action: 'set', scope: '.\u0000AGENTS.md', path: 'AGENTS.md', digest: sha1('older') }] } } },
      ...middleEvents,
      { type: 'user/message', data: { source: { kind: 'agent-instructions', changes: [{ action: 'replace', scope: '.\u0000AGENTS.md', path: 'AGENTS.md', digest: sha1(text) }] } } },
      ...tailEvents,
      { type: 'user/message', data: { source: { kind: 'agent-instructions', changes: [{ action: 'replace', scope: 'user-global\u0000AGENTS.md', path: '~/.dsh/AGENTS.md', digest: sha1('global') }] } } },
    ],
  })
  f.entries.get('a').sessionIds = ['s-global-delta']
  const cat2 = await lib({ action: 'catalog' })
  assert.equal(cat2.documents.find(d => d.id === assigned.id).workspaces.find(w => w.workspaceId === 'a').loadState, 'loaded')
})
import { createHash } from 'node:crypto'
