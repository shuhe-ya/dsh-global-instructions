import { createRulesStore, RulesError, rulesHome, MAX_BYTES } from './rules.js'
import { createLibrary } from './library.js'

export const inject = ['connection', 'workspaceRegistry']
const PATH = '/api/local-global-instructions'
// JSON can expand one input byte into a six-byte escape sequence.
const BODY_LIMIT = 6 * MAX_BYTES + 4096

async function parse(request) {
  if (request.method !== 'POST') throw new RulesError('invalid', 405)
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    throw new RulesError('invalid', 415)
  }
  if (!request.body) throw new RulesError('invalid')
  if (Number(request.headers.get('content-length')) > BODY_LIMIT) throw new RulesError('large', 413)
  let length = 0
  const parts = []
  for await (const chunk of request.body) {
    length += chunk.byteLength
    if (length > BODY_LIMIT) throw new RulesError('large', 413)
    parts.push(chunk)
  }
  try {
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(parts, length)))
  } catch {
    throw new RulesError('invalid')
  }
}

function reply(value, status = 200) {
  return Response.json(value, { status, headers: { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } })
}

export function rulesRoute(store, library) {
  return {
    path: PATH,
    methods: ['POST'],
    requestBody: 'streaming',
    async fetch(request) {
      try {
        const input = await parse(request)
        if (input?.action === 'status' && Object.keys(input).length === 1) {
          return reply(await store.status())
        }
        if (input?.action === 'load' && Object.keys(input).length === 1) {
          return reply(await store.load())
        }
        if (input?.action === 'save' && Object.keys(input).length === 3) {
          return reply(await store.save(input))
        }
        if (library && input?.action) return reply(await library(input))
        throw new RulesError('invalid')
      } catch (error) {
        if (error instanceof RulesError) return reply({ error: error.code }, error.status)
        if (['EACCES', 'EPERM', 'EROFS'].includes(error.code)) return reply({ error: 'permission' }, 403)
        if (['ENOSPC', 'EDQUOT'].includes(error.code)) return reply({ error: 'space' }, 507)
        if (['ENOENT', 'ENOTDIR'].includes(error.code)) return reply({ error: 'unavailable' }, 409)
        return reply({ error: 'storage' }, 500)
      }
    },
  }
}

export function apply(ctx) {
  const home = rulesHome()
  const persistence = () => ctx.get?.('sessionPersistence')
  const route = rulesRoute(createRulesStore(home), createLibrary(home, ctx.workspaceRegistry, undefined, persistence))
  // Interactive owner-only channel: no model tool or context hook.
  ctx.effect(() => ctx.connection.fetch.register(route), 'Global rules editor')
}
