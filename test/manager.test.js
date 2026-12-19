import assert from 'node:assert/strict'
import { mkdtempDisposable, mkdir, readFile, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import { createLibrary } from '../library.js'
import { rulesRoute } from '../index.js'
import { createRulesStore, MAX_BYTES } from '../rules.js'

const source = await readFile(new URL('../client.js', import.meta.url), 'utf8')
const controller = source.slice(source.indexOf('const dictionaries ='), source.indexOf('const css ='))
const client = runInNewContext(`${controller}\n({ dictionaries, createManager, workspaceItems, canCommit, workspaceChoices, formInfo, reviewItems, linkStatus, linkHealth })`, {
  TextEncoder, TextDecoder, AbortController, setTimeout, clearTimeout,
})

async function setup(t, transform) {
  const temp = await mkdtempDisposable(join(tmpdir(), 'lgi-manager-'))
  t.after(() => temp.remove())
  const home = join(temp.path, 'home')
  const entries = new Map()
  for (const [id, title] of [['a', '重复名称'], ['b', '重复名称'], ['c', 'C']]) {
    const path = join(temp.path, id)
    await mkdir(path)
    entries.set(id, { id, title, path })
  }
  const registry = { get: id => entries.get(id), list: () => [...entries.values()] }
  const library = createLibrary(home, registry)
  const route = rulesRoute(createRulesStore(home), library)
  const calls = []
  const manager = runInNewContext(`${controller}\ncreateManager()`, {
    TextEncoder, TextDecoder, AbortController, setTimeout, clearTimeout,
    async fetch(path, options) {
      assert.equal('/' + path, route.path)
      assert.equal(options.credentials, 'same-origin')
      assert.equal(options.cache, 'no-store')
      const payload = JSON.parse(options.body)
      calls.push(payload.action)
      const response = await route.fetch(new Request('http://localhost/' + path, options))
      return transform ? transform(payload, response, options.signal) : response
    },
  })
  t.after(() => manager.dispose())
  const disk = id => join(temp.path, id, 'AGENTS.md')
  return { home, entries, manager, library, calls, disk }
}

test('manager UI action flow creates documents, compares replacements, syncs, unlinks and restores', async t => {
  assert.deepEqual(Object.keys(client.dictionaries.en).sort(), Object.keys(client.dictionaries.zh).sort())
  const f = await setup(t)
  await writeFile(f.disk('a'), '\uFEFFexisting\r\n', { mode: 0o640 })
  const originalMode = (await stat(f.disk('a'))).mode & 0o777

  await f.manager.open()
  assert.equal(f.manager.snapshot().catalog.documents.length, 0)
  f.manager.go('add')
  await f.manager.importWorkspace('a')
  assert.equal(f.manager.snapshot().page, 'edit')
  assert.equal(f.manager.snapshot().form.content, 'existing\n')
  assert.equal(await readFile(f.disk('a'), 'utf8'), '\uFEFFexisting\r\n')
  f.manager.type({ name: 'Shared rules', content: 'v1' })
  await f.manager.save()
  assert.equal(f.manager.snapshot().review.items.length, 0)
  await f.manager.commit()
  let doc = f.manager.snapshot().catalog.documents[0]
  assert.equal(doc.workspaces.length, 0)
  assert.equal(await f.library({ action: 'document', id: doc.id }).then(x => x.content), 'v1')

  f.manager.assign(doc)
  f.manager.select(['a', 'b'])
  await f.manager.sync()
  const assign = f.manager.snapshot().review
  assert.deepEqual(assign.items.map(item => item.kind), ['replaceFile', 'createFile'])
  assert.equal(assign.items[0].needsApproval, true)
  assert.deepEqual(client.canCommit(f.manager.snapshot()), false)
  await f.manager.compare('a')
  let comparison = f.manager.snapshot().comparison
  assert.equal(comparison.before, 'existing\n')
  assert.equal(comparison.after, 'v1')
  f.manager.approve('a', true)
  assert.equal(client.canCommit(f.manager.snapshot()), true)
  await f.manager.commit()
  assert.equal(await readFile(f.disk('a'), 'utf8'), 'v1')
  assert.equal(await readFile(f.disk('b'), 'utf8'), 'v1')
  assert.equal((await stat(f.disk('a'))).mode & 0o777, originalMode)

  doc = f.manager.snapshot().catalog.documents[0]
  await f.manager.read(doc.id, 'edit')
  f.manager.type({ content: 'v2' })
  await f.manager.save()
  assert.equal(f.manager.snapshot().review.items.length, 2)
  assert.ok(f.manager.snapshot().review.items.every(item => !item.needsApproval))
  assert.equal(client.canCommit(f.manager.snapshot()), true)
  await f.manager.commit()
  assert.equal(await readFile(f.disk('a'), 'utf8'), 'v2')
  assert.equal(await readFile(f.disk('b'), 'utf8'), 'v2')

  doc = f.manager.snapshot().catalog.documents[0]
  f.manager.assign(doc)
  f.manager.select(['b'])
  await f.manager.sync()
  const detach = f.manager.snapshot().review.items.find(item => item.id === 'a')
  assert.equal(detach.kind, 'restore')
  assert.equal(detach.needsApproval, true)
  await f.manager.compare('a')
  comparison = f.manager.snapshot().comparison
  assert.equal(comparison.before, 'v2')
  assert.equal(comparison.after, 'existing\n')
  f.manager.approve('a', true)
  await f.manager.commit()
  assert.equal(await readFile(f.disk('a'), 'utf8'), '\uFEFFexisting\r\n')
  assert.equal(await readFile(f.disk('b'), 'utf8'), 'v2')
  doc = f.manager.snapshot().catalog.documents[0]
  assert.deepEqual(doc.workspaces.map(item => item.workspaceId), ['b'])

  await f.manager.remove(doc)
  assert.equal(f.manager.snapshot().page, 'delete')
  assert.equal(client.canCommit(f.manager.snapshot()), false)
  await f.manager.compare('b')
  comparison = f.manager.snapshot().comparison
  assert.equal(comparison.before, 'v2')
  assert.equal(comparison.after, null)
  f.manager.approve('b', true)
  assert.equal(client.canCommit(f.manager.snapshot()), true)
  await f.manager.commit()
  assert.equal(f.manager.snapshot().page, 'list')
  assert.deepEqual(f.manager.snapshot().catalog.documents, [])
  await assert.rejects(stat(f.disk('b')), { code: 'ENOENT' })
  assert.equal(await readFile(f.disk('a'), 'utf8'), '\uFEFFexisting\r\n')
})

test('manager preserves edits outside the plugin and reports partial sync conflicts', async t => {
  const f = await setup(t)
  await f.manager.open()
  f.manager.empty()
  f.manager.type({ name: 'Rules', content: 'managed-v1' })
  await f.manager.save()
  await f.manager.commit()
  let doc = f.manager.snapshot().catalog.documents[0]
  f.manager.assign(doc)
  f.manager.select(['a', 'b'])
  await f.manager.sync()
  await f.manager.commit()
  await writeFile(f.disk('a'), 'external')

  doc = f.manager.snapshot().catalog.documents[0]
  await f.manager.read(doc.id, 'edit')
  f.manager.type({ content: 'managed-v2' })
  await f.manager.save()
  const review = f.manager.snapshot().review
  assert.equal(review.items.find(item => item.id === 'a').changed, true)
  await f.manager.compare('a')
  assert.equal(f.manager.snapshot().comparison.before, 'external')
  f.manager.approve('a', true)
  await writeFile(f.disk('a'), 'external-again')
  const result = await f.manager.commit()
  assert.equal(result.complete, false)
  assert.equal(await readFile(f.disk('a'), 'utf8'), 'external-again')
  assert.equal(await readFile(f.disk('b'), 'utf8'), 'managed-v2')
  const a = f.manager.snapshot().catalog.documents[0].workspaces.find(item => item.workspaceId === 'a')
  assert.equal(a.outdated, true)
  const partial = f.manager.snapshot().result
  f.manager.dismissResult(partial)
  assert.equal(f.manager.snapshot().result, partial)
})

test('manager safely gates an older Host, names copies uniquely and forgets only orphan metadata', async t => {
  const f = await setup(t)
  await f.manager.open()
  f.manager.empty()
  f.manager.type({ name: 'Rules', content: 'v1' })
  await f.manager.save()
  await f.manager.commit()
  const original = f.manager.snapshot().catalog.documents[0]

  f.manager.assign(original)
  f.manager.select(['a'])
  await f.manager.sync()
  await f.manager.compare('a')
  f.manager.approve('a', true)
  await f.manager.commit()
  assert.equal(await readFile(f.disk('a'), 'utf8'), 'v1')

  await f.manager.read(original.id, 'edit')
  await f.manager.save(true)
  assert.equal(f.manager.snapshot().review.name, 'Rules (2)')
  await f.manager.commit()
  assert.deepEqual(f.manager.snapshot().catalog.documents.map(doc => doc.name), ['Rules (2)', 'Rules'])
  assert.deepEqual(f.manager.snapshot().catalog.documents[1].workspaces.map(item => item.workspaceId), ['a'])
  assert.equal(await readFile(f.disk('a'), 'utf8'), 'v1')

  f.entries.delete('a')
  await f.manager.refresh()
  const linked = f.manager.snapshot().catalog.documents.find(doc => doc.name === 'Rules')
  f.manager.assign(linked)
  assert.equal(f.manager.snapshot().selected.length, 1)
  assert.equal(f.manager.snapshot().selected[0], 'a')
  f.manager.select([])
  await f.manager.sync()
  const item = f.manager.snapshot().review.items[0]
  assert.equal(item.kind, 'orphanForget')
  assert.equal(item.compareRequired, false)
  assert.equal(client.canCommit(f.manager.snapshot()), false)
  f.manager.approve('a', true)
  assert.equal(client.canCommit(f.manager.snapshot()), true)
  await f.manager.commit()
  assert.equal(f.manager.snapshot().result.complete, true)
  assert.deepEqual(f.manager.snapshot().catalog.documents.find(doc => doc.name === 'Rules').workspaces, [])
  assert.equal(await readFile(f.disk('a'), 'utf8'), 'v1')

  const oldHost = runInNewContext(`${controller}\ncreateManager()`, {
    TextEncoder, TextDecoder, AbortController, setTimeout, clearTimeout,
    async fetch() { return Response.json({ error: 'invalid' }, { status: 400 }) },
  })
  t.after(() => oldHost.dispose())
  await oldHost.open()
  assert.equal(oldHost.snapshot().error, 'olderHost')
  oldHost.go('add')
  oldHost.empty()
  assert.equal(oldHost.snapshot().page, 'list')
  assert.equal(oldHost.snapshot().error, 'olderHost')
  oldHost.local({ size: 1, arrayBuffer() { throw new Error('must not read') } })
  assert.equal(oldHost.snapshot().error, 'olderHost')
})



test('blank drafts stay clean, long copy names remain unique, and optional comparisons work', async t => {
  const f = await setup(t)
  await f.manager.open()
  f.manager.go('add')
  f.manager.empty()
  f.manager.back()
  assert.equal(f.manager.snapshot().hasDraft, false)
  f.manager.go('add')
  f.manager.empty()
  assert.equal(f.manager.snapshot().page, 'edit')
  const name = 'R'.repeat(80)
  f.manager.type({ name, content: 'private-draft' })
  f.manager.back()
  assert.equal(f.manager.snapshot().hasDraft, true)
  assert.equal(f.manager.snapshot().form, null)
  f.manager.resume()
  assert.equal(f.manager.snapshot().form.content, 'private-draft')
  await f.manager.save()
  await f.manager.commit()
  const original = f.manager.snapshot().catalog.documents[0]
  await f.manager.read(original.id, 'copy')
  assert.equal(f.manager.snapshot().form.name.length, 80)
  assert.match(f.manager.snapshot().form.name, / \(2\)$/)
  await f.manager.save()
  await f.manager.commit()
  await f.manager.read(original.id, 'copy')
  assert.match(f.manager.snapshot().form.name, / \(3\)$/)
  await f.manager.save()
  await f.manager.commit()
  const copy = f.manager.snapshot().catalog.documents[0]
  f.manager.assign(copy)
  f.manager.select(['a'])
  await f.manager.sync()
  assert.equal(f.manager.snapshot().review.items[0].needsApproval, false)
  await f.manager.compare('a')
  assert.equal(f.manager.snapshot().error, '')
  assert.equal(f.manager.snapshot().comparison.before, null)
  assert.equal(f.manager.snapshot().comparison.after, 'private-draft')
  await f.manager.commit()
  assert.equal(await readFile(f.disk('a'), 'utf8'), 'private-draft')
})

test('leaving a slow review cancels it without displaying its late response', async t => {
  const reached = Promise.withResolvers()
  const release = Promise.withResolvers()
  t.after(() => release.resolve())
  let hold = false
  const f = await setup(t, async (payload, response, signal) => {
    if (hold && payload.action === 'review') {
      reached.resolve(signal)
      await release.promise
    }
    return response
  })
  await f.manager.open()
  f.manager.empty()
  f.manager.type({ name: 'Draft', content: 'content' })
  hold = true
  const request = f.manager.save()
  const signal = await reached.promise
  f.manager.back()
  assert.equal(signal.aborted, true)
  assert.equal(f.manager.snapshot().page, 'list')
  assert.equal(f.manager.snapshot().hasDraft, true)
  release.resolve()
  await request
  assert.equal(f.manager.snapshot().review, null)
  assert.equal(f.manager.snapshot().pending, '')
  assert.equal(f.manager.snapshot().catalog.documents.length, 0)
  f.manager.resume()
  assert.equal(f.manager.snapshot().form.content, 'content')
})

test('the owner catalog supplies workspace choices without requiring settings shell hooks', async t => {
  const f = await setup(t)
  await f.manager.open()
  assert.deepEqual(f.manager.snapshot().catalog.workspaces.map(w => w.workspaceId), ['a', 'b', 'c'])
  for (const workspace of f.manager.snapshot().catalog.workspaces) {
    assert.equal(workspace.path, f.entries.get(workspace.workspaceId).path)
    assert.equal(workspace.title, f.entries.get(workspace.workspaceId).title)
  }
  f.entries.delete('b')
  await f.manager.refresh()
  assert.deepEqual(f.manager.snapshot().catalog.workspaces.map(w => w.workspaceId), ['a', 'c'])
})

test('refresh clears obsolete approvals, preserves stale drafts and enables safe independent copies', async t => {
  const f = await setup(t)
  await f.manager.open()
  f.manager.empty()
  f.manager.type({ name: 'Rules', content: 'v1' })
  await f.manager.save()
  await f.manager.commit()
  const original = f.manager.snapshot().catalog.documents[0]
  await f.manager.read(original.id, 'edit')
  f.manager.type({ content: 'local-draft' })
  const revision = (await f.library({ action: 'catalog' })).revision
  const external = await f.library({ action: 'review', change: { op: 'save', id: original.id, revision, name: 'Rules', content: 'remote-v2' } })
  await f.library({ action: 'commit', token: external.token, approvals: [] })
  await f.manager.save()
  assert.equal(f.manager.snapshot().error, 'stale')
  await f.manager.refresh()
  assert.equal(f.manager.snapshot().error, '')
  assert.equal(f.manager.snapshot().form.content, 'local-draft')
  assert.notEqual(f.manager.snapshot().form.revision, f.manager.snapshot().catalog.revision)
  assert.equal(f.manager.snapshot().review, null)
  await f.manager.save(true)
  await f.manager.commit()
  assert.equal((await f.library({ action: 'document', id: original.id })).content, 'remote-v2')
  const copy = f.manager.snapshot().catalog.documents.find(doc => doc.id !== original.id)
  assert.equal((await f.library({ action: 'document', id: copy.id })).content, 'local-draft')
  await writeFile(f.disk('a'), 'external-project-file')
  f.manager.assign(copy)
  f.manager.select(['a'])
  await f.manager.sync()
  await f.manager.compare('a')
  f.manager.approve('a', true)
  assert.equal(client.canCommit(f.manager.snapshot()), true)
  await f.manager.refresh()
  assert.equal(f.manager.snapshot().review, null)
  assert.equal(f.manager.snapshot().approvals.length, 0)
  assert.equal(f.manager.snapshot().comparison, null)
  assert.equal(f.manager.snapshot().selected.length, 1)
  assert.equal(f.manager.snapshot().selected[0], 'a')
  await f.manager.sync()
  assert.equal(client.canCommit(f.manager.snapshot()), false)
  assert.equal(await readFile(f.disk('a'), 'utf8'), 'external-project-file')
})

test('the workspace picker disambiguates duplicate titles and shows a switch before confirming', async t => {
  const { manager, disk, calls } = await setup(t)
  await manager.open()
  manager.empty()
  manager.type({ name: 'First', content: 'original' })
  await manager.save()
  await manager.commit()
  const first = manager.snapshot().catalog.documents[0]
  manager.assign(first)
  manager.select(['a'])
  await manager.sync()
  await manager.commit()
  await manager.read(first.id, 'copy')
  manager.type({ name: 'Second', content: 'different' })
  await manager.save()
  await manager.commit()
  const { catalog } = manager.snapshot()
  const second = catalog.documents[0]
  const choices = client.workspaceChoices(catalog, second)
  assert.deepEqual(Array.from(choices, w => w.showPath), [true, true, false])
  assert.notEqual(choices[0].path, choices[1].path)
  assert.equal(choices[0].otherRule, 'First')
  assert.equal(choices[1].otherRule, null)
  assert.equal(client.workspaceChoices(catalog, null)[0].otherRule, null)
  const before = calls.length
  manager.assign(second)
  manager.select(['a', 'b'])
  await manager.sync()
  assert.equal(manager.snapshot().review.items[0].kind, 'switchRule')
  assert.equal(client.canCommit(manager.snapshot()), false)
  await manager.compare('a')
  manager.approve('a', true)
  assert.equal(client.canCommit(manager.snapshot()), true)
  manager.back()
  assert.deepEqual(Array.from(manager.snapshot().selected), ['a', 'b'])
  assert.equal(manager.snapshot().approvals.length, 0)
  manager.back()
  assert.equal(manager.snapshot().page, 'list')
  assert.deepEqual(calls.slice(before), ['review', 'compare'])
  assert.equal(await readFile(disk('a'), 'utf8'), 'original')
  await assert.rejects(stat(disk('b')), { code: 'ENOENT' })
})

test('workspace chips distinguish disk conflicts, unavailable folders and sync states', () => {
  for (const [link, key] of [
    [{ issue: 'changed', outdated: true }, 'linkChanged'],
    [{ issue: 'large', outdated: true }, 'linkLarge'],
    [{ issue: 'moved' }, 'linkUnavailable'], [{ issue: 'unavailable' }, 'linkUnavailable'],
    [{ issue: 'permission' }, 'linkUnreadable'], [{ missing: true }, 'unregistered'],
    [{ interrupted: true, issue: 'changed' }, 'checkLink'], [{ outdated: true }, 'outOfDate'],
  ]) {
    assert.equal(client.linkStatus(link), key)
    assert.ok(client.dictionaries.zh[key] && client.dictionaries.en[key])
  }
  assert.equal(client.linkStatus({ outdated: false, missing: false }), null)
})

test('partial switch uses the reviewed rule name when an older host omits it', async t => {
  const { manager, entries, disk } = await setup(t, async (request, response) => {
    if (request.action !== 'commit') return response
    const data = await response.json()
    for (const result of data.results) delete result.previous
    return Response.json(data)
  })
  await manager.open()
  for (const [name, workspace] of [['First', 'a'], ['Second', 'b']]) {
    manager.empty()
    manager.type({ name, content: name })
    await manager.save()
    await manager.commit()
    manager.assign(manager.snapshot().catalog.documents[0])
    manager.select([workspace])
    await manager.sync()
    await manager.commit()
  }
  entries.delete('b')
  await manager.refresh()
  manager.assign(manager.snapshot().catalog.documents[0])
  manager.select(['a', 'b', 'c'])
  await manager.sync()
  assert.deepEqual(Array.from(manager.snapshot().review.items, item => item.id), ['a', 'c'])
  await manager.compare('a')
  manager.approve('a', true)
  await writeFile(disk('c'), 'manual')
  await manager.commit()
  const { result } = manager.snapshot()
  assert.equal(result.complete, false)
  assert.equal(result.results.find(row => row.id === 'c').error, 'changed')
  assert.equal(result.results.find(row => row.id === 'a').previous, 'First')
})

test('picker confirms a registration transfer, then unlinks a large file without reading or removing it', async t => {
  const { manager, entries, disk } = await setup(t)
  const current = () => manager.snapshot().catalog.documents[0]
  await manager.open()
  manager.empty()
  manager.type({ name: 'Shared', content: 'managed' })
  await manager.save()
  await manager.commit()
  manager.assign(current())
  manager.select(['a'])
  await manager.sync()
  await manager.commit()

  const old = entries.get('a')
  entries.delete('a')
  entries.set('new', { ...old, id: 'new' })
  await manager.refresh()
  manager.assign(current())
  manager.select(['a', 'new'])
  await manager.sync()
  assert.deepEqual(manager.snapshot().review.items.map(item => item.kind), ['reconnect'])
  manager.approve('new', true)
  assert.equal(client.canCommit(manager.snapshot()), false)
  await manager.compare('new')
  manager.approve('new', true)
  assert.equal(client.canCommit(manager.snapshot()), true)
  await manager.commit()
  assert.deepEqual(current().workspaces.map(w => w.workspaceId), ['new'])

  const oversized = 'x'.repeat(MAX_BYTES + 1)
  await writeFile(disk('a'), oversized)
  await manager.refresh()
  assert.equal(client.linkStatus(current().workspaces[0]), 'linkLarge')
  manager.assign(current())
  manager.select([])
  await manager.sync()
  assert.equal(manager.snapshot().review.items[0].kind, 'largeForget')
  assert.equal(client.canCommit(manager.snapshot()), false)
  manager.approve('new', true)
  assert.equal(client.canCommit(manager.snapshot()), true)
  await manager.commit()
  assert.equal(current().workspaces.length, 0)
  assert.equal((await readFile(disk('a'), 'utf8')) === oversized, true)
})

test('clearing registered workspaces does not accidentally unlink a missing workspace', async t => {
  const { manager, entries, disk } = await setup(t)
  await manager.open()
  manager.empty()
  manager.type({ name: 'Shared', content: 'rules' })
  await manager.save()
  await manager.commit()
  manager.assign(manager.snapshot().catalog.documents[0])
  manager.select(['a'])
  await manager.sync()
  await manager.commit()
  entries.delete('a')
  await manager.refresh()
  const { catalog } = manager.snapshot()
  const doc = catalog.documents[0]
  const choices = client.workspaceChoices(catalog, doc)
  assert.equal(choices.length, 3)
  assert.equal(choices.find(w => w.missing).workspaceId, 'a')
  assert.equal(client.workspaceChoices(catalog, null).length, 2)
  manager.assign(doc)
  manager.selectAll(true)
  assert.deepEqual(Array.from(manager.snapshot().selected).sort(), ['a', 'b', 'c'])
  manager.selectAll(false)
  assert.deepEqual(Array.from(manager.snapshot().selected), ['a'])
  await manager.sync()
  assert.equal(manager.snapshot().review.items[0].kind, 'orphanKeep')
  manager.selectAll(true)
  assert.deepEqual(Array.from(manager.snapshot().selected), ['a'])
  manager.back()
  manager.select([])
  await manager.sync()
  assert.equal(manager.snapshot().review.items[0].kind, 'orphanForget')
  assert.equal(client.canCommit(manager.snapshot()), false)
  manager.close()
  assert.equal(await readFile(disk('a'), 'utf8'), 'rules')
})

test('refresh reapplies explicit checkbox changes without dropping another tab’s new link', async t => {
  const { manager, library, disk, entries } = await setup(t)
  await manager.open()
  manager.empty()
  manager.type({ name: 'Shared', content: 'rules' })
  await manager.save()
  await manager.commit()
  const { catalog } = manager.snapshot()
  const doc = catalog.documents[0]
  manager.assign(doc)
  manager.select(['a', 'c'])
  const review = await library({ action: 'review', change: { op: 'assign', id: doc.id, revision: catalog.revision, workspaceIds: ['b'] } })
  await library({ action: 'commit', token: review.token, approvals: [] })
  entries.delete('c')
  await manager.sync()
  assert.equal(manager.snapshot().error, 'stale')
  await manager.refresh()
  assert.deepEqual(Array.from(manager.snapshot().selected).sort(), ['a', 'b'])
  await manager.sync()
  assert.deepEqual(Array.from(client.reviewItems(manager.snapshot().review.items), item => item.id), ['a'])
  manager.back()
  manager.back()
  assert.equal(await readFile(disk('b'), 'utf8'), 'rules')
  await assert.rejects(stat(disk('a')), { code: 'ENOENT' })
})

test('compact review only omits unchanged rows with no conflicts or approval requirements', () => {
  const items = [{ id: 'skip' }, { id: 'external', changed: true }, { id: 'allow', needsApproval: true },
    { id: 'compare', compareRequired: true }, { id: 'error', error: 'changed' }].map(item => ({ kind: 'unchanged', ...item }))
  items.push({ id: 'restore', kind: 'restore' }, { id: 'switch', kind: 'switchRule' })
  assert.deepEqual(Array.from(client.reviewItems(items), item => item.id), ['external', 'allow', 'compare', 'error', 'restore', 'switch'])
})

test('empty or short drafts are quiet, but long content and stale shared edits are flagged', () => {
  const form = { name: '', content: '', id: null }
  assert.equal(client.formInfo(form).notice, null)
  assert.equal(client.formInfo(form).valid, false)
  form.name = 'Rules'
  form.content = 'Short'
  assert.equal(client.formInfo(form).notice, null)
  assert.equal(client.formInfo(form).valid, true)
  form.content = '界'.repeat(20 * 1024)
  assert.equal(client.formInfo(form).notice, 'bytesHint')
  form.content = 'a'.repeat(1024 * 1024 + 1)
  assert.equal(client.formInfo(form).notice, 'large')
  assert.equal(client.formInfo(form).valid, false)
  const info = client.formInfo({ ...form, id: 'a', revision: 'old', content: 'draft' },
    { revision: 'new', documents: [{ id: 'a', workspaces: [{}, {}] }] })
  assert.equal(info.stale, true)
  assert.equal(info.count, 2)
})

test('native navigation does not load any rule body; transient success never dismisses a newer result', async t => {
  const { manager, calls } = await setup(t)
  await manager.open()
  manager.go('native')
  assert.equal(manager.snapshot().page, 'native')
  manager.back()
  assert.equal(manager.snapshot().page, 'list')
  assert.deepEqual(calls, ['catalog'])
  const local = new File(['\uFEFFexample\r\n'], 'First.md')
  await manager.local(local)
  assert.equal(manager.snapshot().form.name, 'First')
  assert.equal(manager.snapshot().form.content, 'example\n')
  await manager.save()
  await manager.commit()
  const first = manager.snapshot().result
  manager.empty()
  manager.type({ name: 'Second', content: 'body' })
  await manager.save()
  await manager.commit()
  const second = manager.snapshot().result
  manager.dismissResult(first)
  assert.equal(manager.snapshot().result, second)
  manager.dismissResult(second)
  assert.equal(manager.snapshot().result, null)
})

test('Dialog stops native Escape and Tab before document-level modal layers', async () => {
  const start = source.indexOf('function Dialog(')
  const end = source.indexOf('function Actions(', start)
  const dialogSource = source.slice(start, end)
  const effects = []
  const listeners = new Map()
  let shown = false
  let closed = false
  const dialogElement = {
    style: {},
    showModal() { shown = true },
    close() { closed = true },
    getBoundingClientRect() { return { width: 200, height: 100 } },
    addEventListener(type, fn) { listeners.set(type, fn) },
    removeEventListener(type, fn) { if (listeners.get(type) === fn) listeners.delete(type) },
  }
  let refIndex = 0
  const refs = [{ current: dialogElement }, { current: { focus() {} } }, { current: null }, { current: false }]
  const React = {
    useRef(init) { return refs[refIndex++] ?? { current: init } },
    useLayoutEffect(fn) { effects.push(fn) },
    createElement(type, props, ...children) { return { type, props, children } },
  }
  const Dialog = runInNewContext(`(function(React, h) { ${dialogSource}; return Dialog })`, {
    window: { innerWidth: 1024, innerHeight: 768, addEventListener() {}, removeEventListener() {} },
  })(React, React.createElement)

  let dismissed = 0
  const vnode = Dialog({ label: 'Test', dismiss: () => { dismissed++ }, footer: null, children: null })
  assert.equal(vnode.type, 'dialog')
  assert.equal(vnode.props.onKeyDown, undefined)
  assert.equal(effects.length, 1)
  const cleanup = effects[0]()
  assert.equal(shown, true)
  const keydown = listeners.get('keydown')
  assert.equal(typeof keydown, 'function')

  const makeEvent = (key, extra = {}) => ({
    key, isComposing: false, ctrlKey: false, altKey: false, metaKey: false, repeat: false,
    defaultPrevented: false, propagationStopped: false,
    preventDefault() { this.defaultPrevented = true },
    stopPropagation() { this.propagationStopped = true },
    ...extra,
  })

  // Escape stops native propagation, prevents default, and dismisses the inner dialog.
  const esc = makeEvent('Escape')
  keydown(esc)
  assert.equal(esc.defaultPrevented, true)
  assert.equal(esc.propagationStopped, true)
  assert.equal(dismissed, 1)

  // IME composing Escape is ignored.
  const composing = makeEvent('Escape', { isComposing: true })
  keydown(composing)
  assert.equal(composing.defaultPrevented, false)
  assert.equal(composing.propagationStopped, false)
  assert.equal(dismissed, 1)

  // Tab stops propagation to outer modal layers without preventing native dialog focus traversal.
  const tab = makeEvent('Tab')
  keydown(tab)
  assert.equal(tab.defaultPrevented, false)
  assert.equal(tab.propagationStopped, true)
  assert.equal(dismissed, 1)

  cleanup()
  assert.equal(closed, true)
  assert.equal(listeners.has('keydown'), false)
})

test('busy commit error stays retryable, unread partial failure survives reopen, and name/import notices behave cleanly', async t => {
  const f = await setup(t)
  await f.manager.open()
  f.manager.empty()
  // Missing name while content is present gives gentle nameRequired, not nameInvalid.
  f.manager.type({ content: 'hello' })
  assert.equal(client.formInfo(f.manager.snapshot().form).notice, 'nameRequired')
  f.manager.type({ name: 'bad\tname' })
  assert.equal(client.formInfo(f.manager.snapshot().form).notice, 'nameInvalid')
  f.manager.type({ name: 'RetryRule' })
  await f.manager.save()
  assert.equal(client.canCommit(f.manager.snapshot()), true)
  // Simulate a live writer lock so backend genuinely returns 409 busy without consuming the token.
  const repoDir = join(f.home, 'local-global-instructions')
  const lockPath = join(repoDir, 'writing.lock')
  await mkdir(repoDir, { recursive: true, mode: 0o700 })
  await writeFile(lockPath, String(process.pid), { mode: 0o600 })
  await f.manager.commit()
  assert.equal(f.manager.snapshot().error, 'busy')
  assert.equal(client.canCommit(f.manager.snapshot()), true)
  // Release the lock and retry without re-reviewing.
  const { unlink } = await import('node:fs/promises')
  await unlink(lockPath)
  await f.manager.commit()
  assert.equal(f.manager.snapshot().catalog.documents.length, 1)

  // Local file read failure maps to fileRead, not network; imported long/tabbed names are normalized.
  const brokenFile = { name: 'broken.md', size: 10, arrayBuffer: () => Promise.reject(new Error('NotReadableError')) }
  await f.manager.local(brokenFile)
  assert.equal(f.manager.snapshot().error, 'fileRead')
  const messyFile = new File(['body'], '  hello\tworld\n' + 'x'.repeat(90) + '.md')
  await f.manager.local(messyFile)
  assert.equal(f.manager.snapshot().form.name.length <= 80, true)
  assert.equal(/[\x00-\x1f\x7f]/.test(f.manager.snapshot().form.name), false)

  // Partial failure finishing while closed is preserved across reopen.
  let releaseCommit
  const commitReached = Promise.withResolvers()
  const delayed = await setup(t, async (payload, response) => {
    if (payload.action === 'commit' && payload.approvals !== undefined && releaseCommit) {
      commitReached.resolve()
      await releaseCommit.promise
    }
    return response
  })
  await delayed.manager.open()
  delayed.manager.empty()
  delayed.manager.type({ name: 'Doc', content: 'v1' })
  await delayed.manager.save()
  await delayed.manager.commit()
  const doc = delayed.manager.snapshot().catalog.documents[0]
  delayed.manager.assign(doc)
  delayed.manager.select(['a', 'b'])
  await delayed.manager.sync()
  // Mutate workspace a on disk after review so commit partially fails.
  await writeFile(delayed.disk('a'), 'external-change')
  releaseCommit = Promise.withResolvers()
  const pendingCommit = delayed.manager.commit()
  await commitReached.promise
  delayed.manager.close()
  releaseCommit.resolve()
  await pendingCommit
  await delayed.manager.open()
  assert.equal(delayed.manager.snapshot().result?.complete, false)
})

test('linkHealth distinguishes loaded, notLoaded, stale, oversizedBudget and noGit without masking disk errors', () => {
  const health = link => structuredClone(client.linkHealth(link))
  assert.deepEqual(health({ loadState: 'loaded' }), { tags: ['loadLoaded'], warning: false, loaded: true, notes: [] })
  assert.deepEqual(health({ loadState: 'loaded', noGit: true }), { tags: ['loadLoaded'], warning: false, loaded: true, notes: ['loadNoGitTip'] })
  assert.deepEqual(health({ loadState: 'notLoaded', noGit: true }), { tags: ['loadNotLoaded', 'loadNoGit'], warning: true, loaded: false, notes: ['loadNotLoadedTip', 'loadNoGitTip'] })
  assert.deepEqual(health({ loadState: 'loaded', oversizedBudget: true }), { tags: ['loadLoaded', 'loadOverBudget'], warning: true, loaded: false, notes: ['loadOverBudgetTip'] })
  assert.deepEqual(health({ loadState: 'stale' }), { tags: ['loadStale'], warning: false, loaded: false, notes: ['loadStaleTip'] })
  assert.deepEqual(health({ loadState: 'noSession' }), { tags: [], warning: false, loaded: false, notes: ['loadNoSessionTip'] })
  // Disk issues take precedence over health hints.
  assert.deepEqual(health({ issue: 'changed', loadState: 'loaded', oversizedBudget: true }), { tags: [], warning: false, loaded: false, notes: [] })
})
