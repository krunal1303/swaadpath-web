import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { installFakeApi } from '@/test/fakeApi'
import { recipe, user } from '@/test/fixtures'
import { renderApp } from '@/test/renderApp'

const dal = recipe('dal-tadka', 'Dal Tadka')
const links = () => screen.queryAllByRole('link').map((a) => a.getAttribute('href') ?? '')

describe('MVP scope: excluded features are gone', () => {
  it('has no /ai or forgot-password page: both are ordinary "not found" pages', async () => {
    installFakeApi({ user: null, recipes: [dal] })
    for (const path of ['/ai', '/ai?recipe=dal-tadka', '/forgot-password']) {
      const view = renderApp(path)
      expect(await screen.findByRole('heading', { name: 'Page not found' }), path).toBeInTheDocument()
      view.unmount()
    }
  })

  it('offers no assistant, no AI links and no ratings on Home, Explore, a recipe or the sign-in page', async () => {
    installFakeApi({ user, recipes: [dal] })
    for (const [path, ready] of [
      ['/', 'Popular with beginners'],
      ['/explore', 'Dal Tadka'],
      ['/recipes/dal-tadka', 'Dal Tadka'],
    ] as const) {
      const view = renderApp(path)
      await screen.findAllByText(ready, { exact: false })
      expect(links().filter((href) => href.startsWith('/ai')), path).toEqual([])
      expect(document.body.textContent, path).not.toMatch(/Ask SwaadPath|Ask about this recipe|Stuck in the kitchen|rating|stars? rating/i)
      view.unmount()
    }
    installFakeApi({ user: null, recipes: [dal] })
    renderApp('/login')
    await screen.findByRole('heading', { name: 'Welcome back' })
    expect(links().filter((href) => /forgot|reset/.test(href))).toEqual([])
  })
})
