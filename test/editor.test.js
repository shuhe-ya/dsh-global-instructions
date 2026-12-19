import assert from 'node:assert/strict'
import { mkdtempDisposable, readFile, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import { rulesRoute } from '../index.js'
import { createRulesStore } from '../rules.js'

// Exercise the non-rendering part of the single-file client against the real
// handler in memory, without a DOM, listening server or browser credentials.
const source = await readFile(new URL('../client.js', import.meta.url), 'utf8')
const controller = source.slice(source.indexOf('const dictionaries ='), source.indexOf('const css ='))
const { dictionaries, workspaceCount, previewBlocks } = runInNewContext(`${controller}\n({ dictionaries, workspaceCount, previewBlocks })`)

async function setup(t, transform) {
  const dir = await mkdtempDisposable(join(tmpdir(), 'lgi-editor-'))
  t.after(() => dir.remove())
  const file = join(dir.path, 'AGENTS.md')
  const route = rulesRoute(createRulesStore(dir.path))
  const calls = []
  let online = true
  let hold
  // Deliver a response late even if the controller aborts the request. This
  // exercises the local stale-response guard separately from fetch's abort.
  function delay(action) {
    const reached = Promise.withResolvers()
    const release = Promise.withResolvers()
    hold = { action, reached, release }
    t.after(() => release.resolve())
    return { reached: reached.promise, release: release.resolve }
  }
  const editor = runInNewContext(`${controller}\ncreateEditor()`, {
    setTimeout, clearTimeout, AbortController, TextEncoder,
    async fetch(path, options) {
      assert.equal('/' + path, route.path)
      assert.equal(options.credentials, 'same-origin')
      assert.equal(options.cache, 'no-store')
      const { action } = JSON.parse(options.body)
      calls.push(action)
      if (!online) throw new Error('offline')
      const response = await route.fetch(new Request('http://localhost/' + path, options))
      if (hold?.action === action) {
        const { reached, release } = hold
        hold = null
        reached.resolve(options.signal)
        await release.promise
      }
      return transform ? transform(action, response) : response
    },
  })
  t.after(() => editor.dispose())
  return { editor, file, calls, delay, connect: value => { online = value } }
}

function assertCard(editor) {
  const state = editor.snapshot()
  assert.equal(state.mode, 'card')
  assert.equal(state.preview, null)
  assert.equal(state.editor, null)
  assert.equal(state.confirm, '')
  if (state.summary) {
    assert.deepEqual(Object.keys(state.summary).sort(), ['maxBytes', 'modifiedAt', 'path', 'size', 'status'])
  }
}

test('locales have matching keys and workspace counts follow the ready list only', () => {
  assert.deepEqual(Object.keys(dictionaries.en).sort(), Object.keys(dictionaries.zh).sort())
  assert.equal(dictionaries.zh.title, '全局规则')
  const ready = { phase: 'ready', state: 'idle', items: Array(7) }
  assert.equal(workspaceCount(ready), 7)
  assert.equal(workspaceCount({ ...ready, items: Array(8) }), 8)
  assert.equal(workspaceCount({ ...ready, items: [] }), 0)
  assert.equal(workspaceCount({ ...ready, phase: 'pending' }), null)
  assert.equal(workspaceCount({ ...ready, state: 'loading' }), null)
  assert.equal(workspaceCount({ ...ready, state: 'error' }), null)
})

test('opening, refreshing and remounting the card request metadata only', async t => {
  const { editor, file, calls } = await setup(t)
  await editor.open()
  assertCard(editor)
  assert.equal(editor.snapshot().summary.status, 'unset')
  assert.equal(editor.snapshot().summary.modifiedAt, null)
  await assert.rejects(stat(file), { code: 'ENOENT' })
  await writeFile(file, 'saved private text')
  await editor.reload()
  await editor.open()
  assertCard(editor)
  assert.equal(editor.snapshot().summary.status, 'exists')
  assert.equal(editor.snapshot().summary.modifiedAt, (await stat(file)).mtimeMs)
  assert.deepEqual(calls, ['status', 'status', 'status'])
  await editor.view()
  assert.equal(editor.snapshot().preview, 'saved private text')
  assert.equal(editor.snapshot().summary.status, 'configured')
  assert.equal(editor.snapshot().editor, null)
  editor.collapse()
  assertCard(editor)
  assert.doesNotMatch(JSON.stringify(editor.snapshot()), /saved private text/)
  await editor.open()
  assert.deepEqual(calls, ['status', 'status', 'status', 'load', 'status'])
})

test('an older host never triggers a fallback body request until explicit action', async t => {
  const { editor, file, calls } = await setup(t, async (action, response) => {
    if (action === 'status') return Response.json({ error: 'invalid' }, { status: 400 })
    const { size, modifiedAt, ...legacy } = await response.json()
    return Response.json(legacy)
  })
  await writeFile(file, '\uFEFF中\r\n')
  await editor.open()
  assertCard(editor)
  assert.equal(editor.snapshot().error, 'legacy')
  assert.equal(editor.snapshot().summary, null)
  assert.deepEqual(calls, ['status'])
  await editor.view()
  assert.equal(editor.snapshot().preview, '中\n')
  assert.equal(editor.snapshot().summary.size, 8)
  await editor.beginEdit()
  editor.edit('new')
  await editor.save()
  assertCard(editor)
  assert.equal(await readFile(file, 'utf8'), '\uFEFFnew')
})

test('a malformed status response cannot inject file contents into the card', async t => {
  const { editor, calls } = await setup(t, async (_, response) =>
    Response.json({ ...await response.json(), content: 'private' }))
  await editor.open()
  assertCard(editor)
  assert.equal(editor.snapshot().summary, null)
  assert.equal(editor.snapshot().error, 'invalid')
  assert.deepEqual(calls, ['status'])
})

test('a nonzero byte count is neutral until blank or BOM-only content is checked', async t => {
  const { editor, file } = await setup(t)
  for (const text of ['\uFEFF', '  \n\t', '\uFEFF\r\n']) {
    await writeFile(file, text)
    await editor.open()
    assert.equal(editor.snapshot().summary.status, 'exists')
    await editor.view()
    assert.equal(editor.snapshot().summary.status, 'unset')
    assert.equal(editor.snapshot().preview.trim(), '')
    assert.equal(await readFile(file, 'utf8'), text)
  }
  await writeFile(file, '\uFEFFreal rules')
  await editor.beginEdit()
  editor.edit('')
  await editor.save()
  assert.equal(editor.snapshot().confirm, 'clear')
  await editor.save()
  assertCard(editor)
  assert.equal(editor.snapshot().summary.status, 'unset')
  assert.equal(editor.snapshot().summary.size, 0)
  await assert.rejects(readFile(file, 'utf8'), { code: 'ENOENT' })

  // An existing BOM-only file can be cleared and removed from the editor, including across a conflict.
  await writeFile(file, '\uFEFF')
  await editor.beginEdit()
  await editor.save()
  assert.equal(editor.snapshot().confirm, 'clear')
  await editor.save()
  assertCard(editor)
  assert.equal(editor.snapshot().summary.status, 'unset')
  await assert.rejects(readFile(file, 'utf8'), { code: 'ENOENT' })

  // Conflict where disk turned into a BOM-only file while user cleared does not silently skip removal.
  await writeFile(file, 'old rules')
  await editor.beginEdit()
  editor.edit('')
  await editor.save()
  assert.equal(editor.snapshot().confirm, 'clear')
  await writeFile(file, '\uFEFF')
  await editor.save()
  assert.equal(editor.snapshot().mode, 'edit')
  assert.equal(Boolean(editor.snapshot().editor?.latest?.revision), true)
  await editor.replace()
  await editor.replace()
  assertCard(editor)
  await assert.rejects(readFile(file, 'utf8'), { code: 'ENOENT' })
})

test('a draft is hidden on the card, excluded from saved preview and rechecked on resume', async t => {
  const { editor, file, calls } = await setup(t)
  await editor.open()
  await editor.beginEdit()
  editor.edit('private draft')
  await editor.reload()
  assert.equal(editor.snapshot().confirm, 'discard')
  await editor.open()
  assertCard(editor)
  assert.equal(editor.snapshot().hasDraft, true)
  assert.doesNotMatch(JSON.stringify(editor.snapshot()), /private draft/)
  await editor.view()
  assert.equal(editor.snapshot().preview, '')
  assert.equal(editor.snapshot().editor, null)
  assert.doesNotMatch(JSON.stringify(editor.snapshot()), /private draft/)
  await editor.beginEdit()
  assert.equal(editor.snapshot().editor.text, 'private draft')
  assert.equal(editor.snapshot().preview, null)
  assert.equal(editor.snapshot().confirm, '')
  assert.deepEqual(calls, ['status', 'load', 'status', 'load', 'load'])
  await assert.rejects(stat(file), { code: 'ENOENT' })
  await editor.reload()
  assert.equal(editor.snapshot().confirm, 'discard')
  editor.cancel()
  await editor.save()
  assertCard(editor)
  assert.equal(editor.snapshot().saved, true)
  assert.equal(editor.snapshot().hasDraft, false)
  assert.equal(await readFile(file, 'utf8'), 'private draft')
})

test('clear and discard need a fresh confirmation after closing or cancelling', async t => {
  const { editor, file } = await setup(t)
  await writeFile(file, 'original')
  await editor.beginEdit()
  editor.edit('')
  await editor.save()
  assert.equal(editor.snapshot().confirm, 'clear')
  editor.collapse()
  await editor.beginEdit()
  assert.equal(editor.snapshot().confirm, '')
  await editor.save()
  assert.equal(editor.snapshot().confirm, 'clear')
  assert.equal(await readFile(file, 'utf8'), 'original')
  editor.cancel()
  await editor.reload()
  assert.equal(editor.snapshot().confirm, 'discard')
  await editor.reload()
  assert.equal(editor.snapshot().editor.text, 'original')
  assert.equal(editor.snapshot().hasDraft, false)
  editor.edit('')
  await editor.save()
  await editor.save()
  assertCard(editor)
  assert.equal(editor.snapshot().saved, true)
  assert.equal(editor.snapshot().summary.status, 'unset')
  await assert.rejects(readFile(file, 'utf8'), { code: 'ENOENT' })
})

test('failed reads leave no stale preview or clean editor and allow retry', async t => {
  const { editor, file, connect } = await setup(t)
  await writeFile(file, 'first')
  connect(false)
  await editor.open()
  assert.equal(editor.snapshot().error, 'network')
  connect(true)
  await editor.reload()
  assert.equal(editor.snapshot().error, '')
  await editor.view()
  connect(false)
  await editor.reload()
  assert.equal(editor.snapshot().preview, null)
  assert.equal(editor.snapshot().error, 'network')
  connect(true)
  await editor.beginEdit()
  assert.equal(editor.snapshot().editor.text, 'first')
  connect(false)
  await editor.reload()
  assert.equal(editor.snapshot().editor, null)
  assert.equal(editor.snapshot().error, 'network')
  await writeFile(file, 'second')
  connect(true)
  await editor.beginEdit()
  assert.equal(editor.snapshot().editor.text, 'second')
})

test('save error remains visible through editing and undo until a successful retry', async t => {
  const { editor, file, connect } = await setup(t)
  await editor.beginEdit()
  editor.edit('keep me')
  connect(false)
  await editor.save()
  assert.equal(editor.snapshot().saved, false)
  assert.equal(editor.snapshot().editor.text, 'keep me')
  editor.edit('something else')
  editor.edit('')
  assert.equal(editor.snapshot().error, 'network')
  assert.equal(editor.snapshot().hasDraft, false)
  editor.edit('keep me')
  connect(true)
  await editor.save()
  assertCard(editor)
  assert.equal(editor.snapshot().saved, true)
  assert.equal(await readFile(file, 'utf8'), 'keep me')
  connect(false)
  await editor.reload()
  assert.equal(editor.snapshot().error, 'network')
  assert.equal(editor.snapshot().saved, false)
})

test('external edits require explicit replacement, including another change during confirmation', async t => {
  const { editor, file } = await setup(t)
  await editor.beginEdit()
  editor.edit('draft')
  await writeFile(file, 'external')
  await editor.save()
  assert.equal(editor.snapshot().editor.latest.content, 'external')
  assert.equal(editor.snapshot().editor.text, 'draft')
  await editor.save()
  await editor.replace()
  assert.equal(editor.snapshot().confirm, 'replace')
  assert.equal(await readFile(file, 'utf8'), 'external')
  await writeFile(file, 'external 2')
  await editor.replace()
  assert.equal(editor.snapshot().editor.latest.content, 'external 2')
  assert.equal(editor.snapshot().confirm, '')
  assert.equal(await readFile(file, 'utf8'), 'external 2')
  editor.edit('external 2 + draft')
  await editor.replace()
  await editor.replace()
  assert.equal(await readFile(file, 'utf8'), 'external 2 + draft')
  assertCard(editor)
  assert.equal(editor.snapshot().saved, true)
})

test('resuming a conflict rechecks disk even after preview, with no stale replacement option when offline', async t => {
  const { editor, file, connect, calls } = await setup(t)
  await writeFile(file, 'base')
  await editor.beginEdit()
  editor.edit('draft')
  await writeFile(file, 'external 1')
  await editor.save()
  editor.edit('base') // Still a conflict even if the draft equals its starting text.
  await editor.replace()
  editor.collapse()
  assertCard(editor)
  assert.equal(editor.snapshot().hasDraft, true)
  await writeFile(file, 'external 2')
  await editor.view()
  assert.equal(editor.snapshot().preview, 'external 2')
  connect(false)
  await editor.beginEdit()
  assert.equal(editor.snapshot().editor.text, 'base')
  assert.equal(editor.snapshot().editor.latest, null)
  assert.equal(editor.snapshot().error, 'network')
  assert.equal(editor.snapshot().confirm, '')
  const count = calls.length
  editor.edit('newer draft')
  await editor.replace()
  await editor.save()
  assert.equal(calls.length, count)
  assert.equal(editor.snapshot().confirm, '')
  await writeFile(file, 'external 3')
  connect(true)
  await editor.beginEdit()
  assert.equal(editor.snapshot().editor.text, 'newer draft')
  assert.equal(editor.snapshot().editor.latest.content, 'external 3')
  await editor.replace()
  assert.equal(editor.snapshot().confirm, 'replace')
  assert.equal(await readFile(file, 'utf8'), 'external 3')
  editor.cancel()
  await editor.reload()
  assert.equal(editor.snapshot().confirm, 'discard')
  await editor.reload()
  assert.equal(editor.snapshot().editor.text, 'external 3')
  assert.equal(editor.snapshot().hasDraft, false)
})

test('a late conflict after closing never requests the body until resume', async t => {
  const { editor, file, calls, delay } = await setup(t)
  await editor.beginEdit()
  editor.edit('draft')
  await writeFile(file, 'external')
  const delayed = delay('save')
  const save = editor.save()
  const signal = await delayed.reached
  editor.collapse()
  assert.equal(signal.aborted, false)
  delayed.release()
  await save
  assertCard(editor)
  assert.equal(editor.snapshot().hasDraft, true)
  assert.equal(editor.snapshot().error, 'parkedConflict')
  assert.deepEqual(calls, ['load', 'save'])
  await editor.open()
  assert.deepEqual(calls, ['load', 'save', 'status'])
  assert.equal(editor.snapshot().error, 'parkedConflict')
  await writeFile(file, 'most recent')
  await editor.beginEdit()
  assert.equal(editor.snapshot().editor.latest.content, 'most recent')
  assert.equal(editor.snapshot().editor.text, 'draft')
})

test('closing during the conflict read aborts it and ignores its late reply', async t => {
  const { editor, file, delay } = await setup(t)
  await editor.beginEdit()
  editor.edit('draft')
  await writeFile(file, 'external')
  const delayed = delay('load')
  const save = editor.save()
  const signal = await delayed.reached
  assert.equal(editor.snapshot().pending, 'load')
  editor.collapse()
  assert.equal(signal.aborted, true)
  await writeFile(file, 'newer')
  await editor.beginEdit()
  delayed.release()
  await save
  assert.equal(editor.snapshot().editor.latest.content, 'newer')
  assert.equal(editor.snapshot().editor.text, 'draft')
  assert.equal(editor.snapshot().pending, '')
})

test('closing while loading ignores the response even after a new card opens', async t => {
  const { editor, file, delay } = await setup(t)
  await writeFile(file, 'hidden')
  for (const action of [editor.view, editor.beginEdit]) {
    const delayed = delay('load')
    const loading = action()
    const signal = await delayed.reached
    await editor.open()
    assert.equal(signal.aborted, true)
    delayed.release()
    await loading
    assertCard(editor)
    assert.equal(editor.snapshot().summary.status, 'exists')
    assert.equal(editor.snapshot().hasDraft, false)
  }
})

test('closing or reopening during a successful explicit save keeps a single write', async t => {
  const { editor, file, calls, delay } = await setup(t)
  await editor.beginEdit()
  editor.edit('save once')
  const delayed = delay('save')
  const save = editor.save()
  const signal = await delayed.reached
  await editor.save()
  await editor.open()
  assertCard(editor)
  assert.equal(editor.snapshot().pending, 'save')
  assert.equal(signal.aborted, false)
  delayed.release()
  await save
  assert.deepEqual(calls, ['load', 'save'])
  assertCard(editor)
  assert.equal(editor.snapshot().hasDraft, false)
  assert.equal(editor.snapshot().saved, true)
  assert.equal(await readFile(file, 'utf8'), 'save once')
})

test('Markdown preview preserves content and falls back to source on ambiguous fences or large documents', () => {
  const blocks = previewBlocks('# Heading\n- A\n- B\n3. Third\n> Note\n```js\n# literal\n\n````\n~~~ c++\ncode\n~~~\n<img src="local">')
  assert.deepEqual(Array.from(blocks, b => b.kind), ['h3', 'ul', 'ol', 'blockquote', 'pre', 'pre', 'p'])
  assert.equal(blocks[1].items.length, 2)
  assert.equal(blocks[2].items[0].number, 3)
  assert.equal(blocks[4].lines.join('\n'), '# literal\n')
  assert.equal(blocks[5].lines[0], 'code')
  assert.equal(blocks[6].text, '<img src="local">')
  for (const input of ['```inline```', '```code``` after', '```js\nunclosed', '~~~\n```', '```a b\nbody\n```',
    'x'.repeat(128 * 1024 + 1), 'line\n'.repeat(1501), '- item\n'.repeat(1501)]) {
    assert.equal(previewBlocks(input), null)
  }
})

test('preview keeps nested list structure, explicit numbering and blank lines', () => {
  const blocks = previewBlocks('- Parent\n  3. Third\n    - Child\n\n  4. Fourth\n- Next\n\n\nAfter')
  assert.deepEqual(Array.from(blocks, b => b.kind), ['ul', 'gap', 'p'])
  assert.equal(blocks[1].lines, 2)
  assert.equal(blocks[0].items[1].text, 'Next')
  const nested = blocks[0].items[0].children[0]
  assert.equal(nested.kind, 'ol')
  assert.equal(nested.items[0].number, 3)
  assert.equal(nested.items[0].children[0].items[0].text, 'Child')
  assert.equal(nested.items[1].gap, 1)
  assert.equal(previewBlocks('- Parent\n  continued paragraph'), null)
  assert.equal(previewBlocks(Array.from({ length: 7 }, (_, i) => '  '.repeat(i) + '- level').join('\n')), null)
})
