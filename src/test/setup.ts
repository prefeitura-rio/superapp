import '@testing-library/jest-dom/vitest'
import { configure } from '@testing-library/dom'
import { afterAll, afterEach, beforeAll, vi } from 'vitest'

// Under parallel test runs the React Query fetch + MSW + re-render cycle can
// exceed the default 1000 ms findBy* timeout.
configure({ asyncUtilTimeout: 5000 })

import { setupTestEnv } from './mocks/env'
import { server } from './mocks/server'

// Setup test environment variables before anything else
setupTestEnv()

// jsdom doesn't implement window.matchMedia — polyfill it for components that
// use prefers-color-scheme (e.g. ThemeAwareVideo). Guard against node env tests.
if (typeof window !== 'undefined') {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  })

  // vaul (Drawer) calls setPointerCapture on pointerdown; jsdom does not implement it.
  Element.prototype.hasPointerCapture ??= () => false
  Element.prototype.setPointerCapture ??= () => {}
  Element.prototype.releasePointerCapture ??= () => {}
}

// jsdom doesn't implement the Pointer Capture API. Vaul (the library behind BottomSheet
// and Drawer) calls setPointerCapture on pointerdown, which throws an unhandled TypeError
// and can turn real failures into false positives. Guard against node env tests.
if (typeof Element !== 'undefined' && !Element.prototype.setPointerCapture) {
  Element.prototype.setPointerCapture = vi.fn()
  Element.prototype.releasePointerCapture = vi.fn()
  Element.prototype.hasPointerCapture = vi.fn(() => false)
}

// Mock next/cache
vi.mock('next/cache', () => ({
  revalidateTag: vi.fn(),
  revalidatePath: vi.fn(),
  updateTag: vi.fn(),
  unstable_cache: vi.fn(fn => fn),
}))

// Mock next/headers
vi.mock('next/headers', () => ({
  cookies: vi.fn(() => ({
    get: vi.fn((name: string) => {
      if (name === 'access_token') {
        return { value: 'mock-access-token' }
      }
      return undefined
    }),
    set: vi.fn(),
    delete: vi.fn(),
  })),
  headers: vi.fn(() => new Headers()),
}))

// Mock @/lib/user-info
vi.mock('@/lib/user-info', () => ({
  getUserInfoFromToken: vi.fn().mockResolvedValue({
    cpf: '12345678901',
    name: 'Test User',
  }),
}))

// Setup MSW server
beforeAll(() => {
  server.listen({ onUnhandledRequest: 'warn' })
})

afterEach(() => {
  server.resetHandlers()
})

afterAll(() => {
  server.close()
})
