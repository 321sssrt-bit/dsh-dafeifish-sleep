import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { registerHooks } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

const hook = registerHooks({
  resolve(specifier, context, next) {
    if (specifier !== '@deepseek-ai/schemastery') return next(specifier, context)
    const source = 'const chain = new Proxy({}, { get: () => () => chain }); export default chain'
    return { url: 'data:text/javascript,' + encodeURIComponent(source), shortCircuit: true }
  },
})
const { apply } = await import('../index.js')
hook.deregister()
const reject = { kind: 'reject' }
const payload = { step: 1, agent: { id: 'fish' }, messages: [{ source: { id: 'friend' }, content: 'private' }] }

async function setup(t, overrides = {}, fetcher = async () => { throw new Error('offline') }) {
  const home = await mkdtemp(join(tmpdir(), 'dsh-sleep-'))
  const oldHome = process.env.DSH_HOME
  process.env.DSH_HOME = home
  t.after(async () => {
    if (oldHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = oldHome
    await rm(home, { recursive: true, force: true })
  })
  const fetch = t.mock.method(globalThis, 'fetch', fetcher)
  const warnings = t.mock.method(console, 'warn', () => {})
  t.mock.timers.enable({ apis: ['Date'] })
  const values = { enabled: true, workDays: [1, 2, 3, 4, 5], workStart: '09:00',
    workEnd: '18:00', timezone: 'UTC', allowIds: [], ...overrides }
  const config = Object.fromEntries(Object.keys(values).map(key => [key, { get: () => values[key] }]))
  let listener
  apply({ on(event, callback) { assert.equal(event, 'agent/pre-step'); listener = callback } }, config)
  const run = (iso, input = payload, next = () => 'enter') => {
    t.mock.timers.setTime(Date.parse(iso))
    return listener(input, next)
  }
  return { run, values, fetch, warnings, dir: join(home, 'dafeifish-sleep') }
}

test('左闭右开，开关热更新，白名单仅认 agent.id，续步和空消息放行', async t => {
  const { run, values, dir } = await setup(t, { allowIds: ['friend'] })
  const late = '2025-01-02T18:00Z'
  assert.equal(await run('2025-01-02T09:00Z'), 'enter')
  assert.deepEqual(await run(late), reject)
  assert.deepEqual(JSON.parse(await readFile(join(dir, 'sleep.jsonl'), 'utf8')), {
    ts: '2025-01-02T18:00:00.000Z', date: '2025-01-02', time: '18:00',
    timezone: 'UTC', agentId: 'fish', reason: 'outside-hours',
  })
  for (const change of [{ step: 2 }, { messages: [] }, { messages: undefined }]) {
    assert.equal(await run(late, { ...payload, ...change }), 'enter')
  }
  values.allowIds = ['fish']
  assert.equal(await run(late), 'enter')
  values.allowIds = []
  values.enabled = false
  assert.equal(await run(late), 'enter')
})

test('北京时区按开班日识别跨年放假和补班，并发去重且写入缓存', async t => {
  const data = { year: 2019, days: [{ date: '2018-12-31', isOffDay: true },
    { date: '2019-01-01', isOffDay: true }, { date: '2019-02-02', isOffDay: false }] }
  const { run, values, fetch, dir } = await setup(t, {
    timezone: 'PRC', workStart: '22:00', workEnd: '06:00',
  }, async url => ({ ok: true, json: async () => url.endsWith('/2019.json') ? data :
    { year: 2018, days: [{ date: '2018-01-01', isOffDay: true }] } }))
  const holiday = '2018-12-31T19:00Z'
  assert.deepEqual(await Promise.all([run(holiday), run(holiday)]), [reject, reject])
  assert.deepEqual(await run('2019-01-01T19:00Z'), reject)
  assert.equal(await run('2019-02-02T19:00Z'), 'enter')
  assert.deepEqual(await run('2019-02-02T22:00Z'), reject)
  assert.deepEqual(JSON.parse(await readFile(join(dir, 'holidays-2019.json'), 'utf8')), data)
  values.timezone = 'Asia/Tokyo'
  assert.equal(await run(holiday), 'enter')
  assert.deepEqual(await run('2019-02-02T19:00Z'), reject)
  assert.equal(fetch.mock.callCount(), 2)
})
test('拉取失败降级，坏时区放行，下游错误原样透传一次', async t => {
  const { run, values, fetch, warnings } = await setup(t, { timezone: 'Asia/Shanghai' })
  const work = '2025-01-02T01:00Z'
  assert.deepEqual(await run('2025-01-04T01:00Z'), reject)
  assert.equal(await run(work), 'enter')
  assert.equal(fetch.mock.callCount(), 2)
  const error = new Error('downstream')
  const next = t.mock.fn(async () => { throw error })
  await assert.rejects(run(work, payload, next), thrown => thrown === error)
  assert.equal(next.mock.callCount(), 1)
  values.timezone = 'invalid'
  assert.equal(await run(work), 'enter')
  assert.equal(warnings.mock.callCount(), 2)
})
test('日志写入失败仍拒绝', async t => {
  const { run, dir, warnings } = await setup(t)
  await writeFile(dir, '')
  assert.deepEqual(await run('2025-01-02T18:00Z'), reject)
  assert.equal(warnings.mock.callCount(), 1)
})
