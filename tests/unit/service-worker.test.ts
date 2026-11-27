import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { describe, expect, it } from 'vitest'

const ORIGIN = 'https://cash.example'

/** Runs the real worker file against a stand-in cache and an unreachable network. */
function worker() {
  const listeners: Record<string, (event: unknown) => void> = {}
  const stored: string[] = []
  const caches = {
    open: async () => ({
      addAll: async (requests: { url: string }[]) =>
        void stored.push(...requests.map((r) => r.url)),
    }),
    keys: async () => [],
    match: async (path: string) => `cached ${path}`,
  }
  runInNewContext(readFileSync('public/sw.js', 'utf8'), {
    self: {
      location: { origin: ORIGIN },
      addEventListener: (name: string, run: (event: unknown) => void) => (listeners[name] = run),
      skipWaiting: async () => {},
    },
    caches,
    fetch: async () => {
      throw new TypeError('offline')
    },
    Request: class {
      constructor(public url: string) {}
    },
    URL,
  })
  const request = (path: string, { method = 'GET', mode = 'cors', origin = ORIGIN } = {}) => {
    let answer: Promise<unknown> | undefined
    listeners.fetch!({
      request: { url: origin + path, method, mode },
      respondWith: (value: Promise<unknown>) => (answer = value),
    })
    return answer
  }
  return { listeners, stored, request }
}

describe('service worker', () => {
  it('stores only public files at install', async () => {
    const { listeners, stored } = worker()
    let done: Promise<unknown> | undefined
    listeners.install!({ waitUntil: (value: Promise<unknown>) => (done = value) })
    await done
    expect(stored).toEqual(['/offline.html', '/favicon.svg', '/brand/icon-192.png'])
  })

  it('shows the offline page when a page cannot be reached', async () => {
    await expect(worker().request('/app', { mode: 'navigate' })).resolves.toBe(
      'cached /offline.html',
    )
  })

  it('leaves records, writes and other origins to the network', () => {
    const { request } = worker()
    expect(request('/api/workspace')).toBeUndefined()
    expect(request('/api/transactions?page=1')).toBeUndefined()
    expect(request('/api/transactions', { method: 'POST' })).toBeUndefined()
    expect(request('/rest/v1/accounts', { origin: 'https://db.example' })).toBeUndefined()
    expect(request('/_nuxt/entry.js')).toBeUndefined()
  })
})
