import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { chmod, link, mkdir, mkdtempDisposable, readFile, readdir, realpath, rename, stat, symlink, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { rulesRoute } from '../index.js'
import { createRulesStore, MAX_BYTES, readCurrent, removeChecked, rulesHome, writeChecked } from '../rules.js'

const dsh = process.env.DSH_INSTALL_DIR && createRequire(join(process.env.DSH_INSTALL_DIR, 'package.json'))
const native = { skip: !dsh && 'Run inside DSH to test the installed loaders' }

async function fixture(t) {
  const dir = await mkdtempDisposable(join(tmpdir(), 'lgi-fixture-'))
  t.after(() => dir.remove())
  const home = join(dir.path, 'private')
  const file = join(home, 'AGENTS.md')
  const store = createRulesStore(home)
  return { root: dir.path, home, file, store }
}

function request(path, data) {
  return new Request(`http://localhost${path}`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data),
  })
}

test('home resolution agrees with DSH and is independent of the workspace', native, () => {
  const { resolveDshHome } = dsh('@deepseek-ai/dsh-home-paths')
  for (const value of ['', '   ', '~', '~/.custom', '~\\.alt', '/tmp/custom/../home', 'relative/path']) {
    assert.equal(rulesHome(value), resolveDshHome(undefined, { DSH_HOME: value }))
  }
})

test('card status only returns metadata, including for content that cannot be decoded', async t => {
  const { store, home, file } = await fixture(t)
  const route = rulesRoute(store)
  const status = () => route.fetch(request(route.path, { action: 'status' }))
  const absent = await status()
  assert.equal(absent.status, 200)
  assert.equal(absent.headers.get('cache-control'), 'no-store')
  assert.deepEqual(await absent.json(), { path: file, size: 0, modifiedAt: null, maxBytes: MAX_BYTES })
  await assert.rejects(stat(home), { code: 'ENOENT' })
  await mkdir(home)
  await writeFile(file, Buffer.from([0xff, 0xfe]))
  const { mtimeMs } = await stat(file)
  assert.deepEqual(await (await status()).json(), { path: file, size: 2, modifiedAt: mtimeMs, maxBytes: MAX_BYTES })
  await assert.rejects(store.load(), { code: 'encoding' })
  assert.equal((await route.fetch(request(route.path, { action: 'status', path: 'other' }))).status, 400)
})

test('loading is read-only; first save, reopen, change and clear preserve exact text', async t => {
  const { store, home, file } = await fixture(t)
  const initial = await store.load()
  assert.equal(initial.revision, null)
  assert.equal(initial.content, '')
  await assert.rejects(stat(home), { code: 'ENOENT' })
  const content = '# 约定\n\n- 示例 🌏  \n'
  const saved = await store.save({ revision: null, content })
  assert.equal(saved.path, file)
  assert.match(saved.revision, /^[a-f0-9]{64}$/)
  assert.deepEqual(await createRulesStore(home).load(), saved)
  assert.equal(await readFile(file, 'utf8'), content)
  assert.equal((await stat(file)).mode & 0o777, 0o600)
  const cleared = await store.save({ revision: saved.revision, content: '' })
  assert.equal(cleared.revision, null)
  assert.equal(cleared.size, 0)
  await assert.rejects(stat(file), { code: 'ENOENT' })
  assert.deepEqual(await readdir(home), [])
})

test('preserves permission bits, CRLF and UTF-8 BOM on replacement', async t => {
  const { store, file, home } = await fixture(t)
  await mkdir(home)
  await writeFile(file, '\uFEFF第一行\r\n第二行\r\n')
  await chmod(file, 0o640)
  const initial = await store.load()
  assert.equal(initial.content, '第一行\n第二行\n')
  await store.save({ ...initial, content: '新内容\n' })
  assert.equal(await readFile(file, 'utf8'), '\uFEFF新内容\r\n')
  assert.equal((await stat(file)).mode & 0o777, 0o640)
  await chmod(file, 0o440)
  await assert.rejects(store.save({ ...await store.load(), content: 'no' }), { code: 'permission' })
})

test('an edit during the directory guard survives even when the byte length is unchanged', async t => {
  const { store, file, home } = await fixture(t)
  await store.save({ revision: null, content: 'before' })
  const current = await readCurrent(file)
  await assert.rejects(writeChecked(file, current, Buffer.from('plugin'), current.mode,
    () => writeFile(file, 'manual')), { code: 'changed' })
  assert.equal(await readFile(file, 'utf8'), 'manual')
  assert.deepEqual(await readdir(home), ['AGENTS.md'])
})

test('a replacement file with matching content and permissions is not overwritten during the guard', async t => {
  const { store, file, home } = await fixture(t)
  await store.save({ revision: null, content: 'before' })
  const current = await readCurrent(file)
  const replacement = join(home, 'editor-save.tmp')
  await writeFile(replacement, current.raw, { flag: 'wx', mode: current.mode })
  assert.equal(await realpath(replacement), replacement)
  assert.equal(await realpath(file), file)
  const saved = await stat(replacement)
  await assert.rejects(writeChecked(file, current, Buffer.from('plugin'), current.mode,
    () => rename(replacement, file)), { code: 'changed' })
  assert.equal((await stat(file)).ino, saved.ino)
  assert.equal(await readFile(file, 'utf8'), 'before')
  assert.deepEqual(await readdir(home), ['AGENTS.md'])
})

test('removing a managed file rechecks edits and permissions after the directory guard', async t => {
  const { store, file } = await fixture(t)
  await store.save({ revision: null, content: 'managed' })
  const current = await readCurrent(file)
  await assert.rejects(removeChecked(file, current, () => writeFile(file, 'by hand')), { code: 'changed' })
  assert.equal(await readFile(file, 'utf8'), 'by hand')
  const edited = await readCurrent(file)
  await assert.rejects(removeChecked(file, edited, () => chmod(file, 0o640)), { code: 'changed' })
  assert.equal((await stat(file)).mode & 0o777, 0o640)
  assert.equal(await readFile(file, 'utf8'), 'by hand')
})

test('rejects stale and racing writes, then accepts a new revision', async t => {
  const { store, file } = await fixture(t)
  const attempts = await Promise.allSettled(['one', 'two'].map(content => store.save({ revision: null, content })))
  assert.equal(attempts[0].status, 'fulfilled')
  assert.equal(attempts[1].reason.code, 'changed')
  const state = await store.load()
  await writeFile(file, 'external edit')
  await assert.rejects(store.save({ ...state, content: 'stale' }), { code: 'changed' })
  assert.equal(await readFile(file, 'utf8'), 'external edit')
  await store.save({ ...await store.load(), content: 'merged' })
  assert.equal(await readFile(file, 'utf8'), 'merged')
})

test('independent first saves cannot replace each other', async t => {
  const { store, home } = await fixture(t)
  const attempts = await Promise.allSettled([store, createRulesStore(home)].map((s, index) =>
    s.save({ revision: null, content: String(index) })))
  assert.equal(attempts.filter(result => result.status === 'fulfilled').length, 1)
  assert.deepEqual(await readdir(home), ['AGENTS.md'])
})

test('a first save interrupted after publication remains readable and recovers on the next save', async t => {
  const { home, file } = await fixture(t)
  const child = spawnSync(process.execPath, ['--input-type=module', '-e', `
    import fs from 'node:fs/promises'
    import { syncBuiltinESMExports } from 'node:module'
    import { dirname } from 'node:path'
    const publish = fs.link
    fs.link = async (from, to) => {
      await publish(from, to)
      if (to === process.argv[1]) process.exit(73)
    }
    syncBuiltinESMExports()
    const { createRulesStore } = await import(process.argv[2])
    await createRulesStore(dirname(process.argv[1])).save({ revision: null, content: 'interrupted' })
  `, file, new URL('../rules.js', import.meta.url).href], { encoding: 'utf8', timeout: 5000 })
  assert.equal(child.status, 73, child.stderr)
  const before = await readdir(home)
  const restarted = createRulesStore(home)
  const current = await restarted.load()
  assert.equal(current.content, 'interrupted')
  assert.equal((await restarted.status()).size, 'interrupted'.length)
  assert.deepEqual(await readdir(home), before, 'reading must not clean up files')
  await writeFile(file, 'external')
  await assert.rejects(restarted.save({ revision: current.revision, content: 'stale' }), { code: 'changed' })
  assert.equal((await restarted.load()).content, 'external')
  const latest = await restarted.load()
  await restarted.save({ revision: latest.revision, content: 'recovered' })
  assert.equal((await createRulesStore(home).load()).content, 'recovered')
  assert.deepEqual(await readdir(home), ['AGENTS.md'])
})

test('a real first-save cleanup permission failure is reported and can be recovered', {
  skip: process.platform !== 'linux' || process.getuid?.() === 0,
}, async t => {
  const { home, file } = await fixture(t)
  const child = spawnSync(process.execPath, ['--input-type=module', '-e', `
    import fs from 'node:fs/promises'
    import { syncBuiltinESMExports } from 'node:module'
    import { dirname } from 'node:path'
    const publish = fs.link
    fs.link = async (from, to) => {
      await publish(from, to)
      if (to === process.argv[1]) await fs.chmod(dirname(to), 0o500)
    }
    syncBuiltinESMExports()
    const { createRulesStore } = await import(process.argv[2])
    try {
      await createRulesStore(dirname(process.argv[1])).save({ revision: null, content: 'permission failure' })
      process.stdout.write(JSON.stringify({ saved: true }))
    } catch (error) {
      process.stdout.write(JSON.stringify({ error: error.code }))
    }
  `, file, new URL('../rules.js', import.meta.url).href], { encoding: 'utf8', timeout: 5000 })
  await chmod(home, 0o700)
  assert.equal(child.status, 0, child.stderr)
  assert.deepEqual(JSON.parse(child.stdout), { error: 'EACCES' })
  const restarted = createRulesStore(home)
  const current = await restarted.load()
  assert.equal(current.content, 'permission failure')
  await restarted.save({ revision: current.revision, content: 'recovered' })
  assert.equal((await restarted.load()).content, 'recovered')
  assert.deepEqual(await readdir(home), ['AGENTS.md'])
})

for (const kind of ['symlink', 'hardlink', 'directory']) {
  test(`leaves ${kind} targets alone`, async t => {
    const { store, home, file, root } = await fixture(t)
    await mkdir(home)
    const other = join(root, 'other.txt')
    await writeFile(other, 'do not edit')
    if (kind === 'symlink') await symlink(other, file)
    if (kind === 'hardlink') await link(other, file)
    if (kind === 'directory') await mkdir(file)
    await assert.rejects(store.status(), { code: 'special' })
    await assert.rejects(store.load(), { code: 'special' })
    await assert.rejects(store.save({ content: 'blocked', revision: null }), { code: 'special' })
    assert.equal(await readFile(other, 'utf8'), 'do not edit')
  })
}

test('binary, malformed and over-budget content never silently truncates the file', async t => {
  const { store, file, home } = await fixture(t)
  await assert.rejects(store.save({ revision: null, content: 'a\0b' }), { code: 'encoding' })
  await assert.rejects(store.save({ revision: null, content: '\ud800' }), { code: 'encoding' })
  await assert.rejects(store.save({ revision: null, content: '文'.repeat(Math.ceil(MAX_BYTES / 3)) }), { code: 'large' })
  await mkdir(home)
  const badBytes = Buffer.from([0xff, 0xfe])
  await writeFile(file, badBytes)
  await assert.rejects(store.load(), { code: 'encoding' })
  await assert.rejects(store.save({ revision: null, content: 'x' }), { code: 'encoding' })
  assert.deepEqual(await readFile(file), badBytes)
  await writeFile(file, Buffer.alloc(MAX_BYTES + 1))
  await assert.rejects(store.load(), { code: 'large' })
})

test('request contract: no redirects to other files, malformed JSON, or unversioned writes', async t => {
  const { store, home } = await fixture(t)
  const route = rulesRoute(store)
  const send = data => route.fetch(request(route.path, data))
  for (const input of [null, { action: 'remove' }, { action: 'save', content: 'x' },
    { action: 'save', revision: null, path: 'x', content: 'x' }, { action: 'save', revision: 3, content: 'x' },
    { action: 'load', path: 'somewhere' }]) {
    assert.equal((await send(input)).status, 400)
  }
  assert.equal((await route.fetch(new Request('http://localhost/'))).status, 405)
  const text = new Request('http://localhost/', { method: 'POST', body: 'plain text' })
  assert.equal((await route.fetch(text)).status, 415)
  const broken = new Request('http://localhost/', { method: 'POST', body: '{', headers: { 'content-type': 'application/json' } })
  assert.equal((await route.fetch(broken)).status, 400)
  assert.equal((await send({ action: 'save', revision: null, content: 'x'.repeat(MAX_BYTES + 1) })).status, 413)
  const huge = request(route.path, { action: 'load' })
  huge.headers.set('content-length', String(7 * MAX_BYTES))
  assert.equal((await route.fetch(huge)).status, 413)
  await assert.rejects(stat(home), { code: 'ENOENT' })
})

test('DSH owner-only route: save, conflict, load, and unmount', native, async t => {
  const { store } = await fixture(t)
  const { Context } = dsh('@deepseek-ai/cordis')
  const { HostConnectionService } = dsh('@deepseek-ai/dsh-client-connection')
  const ctx = new Context()
  t.after(() => ctx.fiber.dispose())
  // No listener or browser credentials: dispatch inside the isolated Cordis tree.
  const connection = new HostConnectionService(ctx, [], undefined)
  const channel = connection.createSharedFetchHandler('/api')
  const route = rulesRoute(store)
  const dispose = ctx.effect(() => ctx.connection.fetch.register(route))
  const send = (data, peer = connection.browserPeer) => channel.fetch(request(route.path, data), peer)
  for (const data of [{ action: 'status' }, { action: 'load' }, { action: 'save', content: 'no', revision: null }]) {
    assert.equal((await send(data, { principal: { kind: 'guest' } })).status, 403)
  }
  assert.equal((await send({ action: 'status' })).status, 200)
  const save = await send({ action: 'save', revision: null, content: '全局' })
  assert.equal(save.status, 200)
  assert.equal(save.headers.get('cache-control'), 'no-store')
  const stale = await send({ action: 'save', revision: null, content: 'outdated' })
  assert.equal(stale.status, 409)
  assert.equal((await stale.json()).error, 'changed')
  assert.equal((await (await send({ action: 'load' })).json()).content, '全局')
  await dispose()
  assert.equal((await send({ action: 'load' })).status, 404)
})

test('native DSH loads global rules in two isolated workspaces without mixing project rules', native, async t => {
  const { loadBaselineInstructions } = dsh('@deepseek-ai/dsh-agent-instructions')
  const { root, home, store } = await fixture(t)
  const shared = join(root, 'shared')
  const first = join(root, 'first')
  const second = join(root, 'second')
  for (const dir of [first, second, shared]) await mkdir(dir)
  await writeFile(join(first, 'AGENTS.md'), 'LOCAL_ONLY_A')
  await writeFile(join(shared, 'AGENTS.md'), 'SHARED_HELPER')
  const load = cwd => loadBaselineInstructions({ cwd, projectRoot: cwd, dshHome: home, agentsHome: shared, maxBytes: 65536 })
  const saved = await store.save({ revision: null, content: 'GLOBAL_EXAMPLE_1' })
  const a = (await load(first)).text
  const b = (await load(second)).text
  assert.match(a, /GLOBAL_EXAMPLE_1[\s\S]*SHARED_HELPER[\s\S]*LOCAL_ONLY_A/)
  assert.match(b, /GLOBAL_EXAMPLE_1[\s\S]*SHARED_HELPER/)
  assert.doesNotMatch(b, /LOCAL_ONLY_A/)
  await store.save({ revision: saved.revision, content: 'GLOBAL_EXAMPLE_2' })
  for (const cwd of [first, second]) {
    const { text } = await load(cwd)
    assert.match(text, /GLOBAL_EXAMPLE_2/)
    assert.doesNotMatch(text, /GLOBAL_EXAMPLE_1/)
  }
  assert.equal(await readFile(join(first, 'AGENTS.md'), 'utf8'), 'LOCAL_ONLY_A')
  assert.equal(await readFile(join(shared, 'AGENTS.md'), 'utf8'), 'SHARED_HELPER')
  assert.deepEqual(await readdir(second), [])

  // Clearing removes the native global file completely so DSH does not inject an empty header.
  const current = await store.load()
  await store.save({ revision: current.revision, content: '' })
  const afterClear = await load(second)
  assert.match(afterClear.text, /SHARED_HELPER/)
  assert.doesNotMatch(afterClear.text, /\$DSH_HOME\/AGENTS\.md/)
})

test('clearing native global rules rejects concurrent external edits without deleting them', async t => {
  const { store, file } = await fixture(t)
  const saved = await store.save({ revision: null, content: 'before' })
  await writeFile(file, 'external')
  await assert.rejects(store.save({ revision: saved.revision, content: '' }), { code: 'changed' })
  assert.equal(await readFile(file, 'utf8'), 'external')

  // Whitespace-only save also removes the native global file cleanly.
  const latest = await store.load()
  const removed = await store.save({ revision: latest.revision, content: '   \n\t ' })
  assert.equal(removed.revision, null)
  assert.equal(removed.size, 0)
  await assert.rejects(stat(file), { code: 'ENOENT' })
})
