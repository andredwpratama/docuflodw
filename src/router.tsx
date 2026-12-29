import type { QueryClient } from '@tanstack/react-query'
import {
  createRootRouteWithContext,
  createRoute,
  createRouter,
  lazyRouteComponent,
  Outlet,
  redirect,
} from '@tanstack/react-router'
import { ApiError } from './api/client'
import { documentsQuery, meQuery } from './api/queries'
import { ToastProvider } from './components/toast'
import { Trouble } from './components/trouble'
import { SignIn } from './features/account/sign-in'

const root = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  component: () => (
    <ToastProvider>
      <Outlet />
    </ToastProvider>
  ),
  errorComponent: ({ error }) => <Trouble error={error} />,
  notFoundComponent: () => <Trouble missing />,
})

const signIn = createRoute({
  getParentRoute: () => root,
  path: '/sign-in',
  validateSearch: (search: Record<string, unknown>): { ended?: boolean; error?: string } => ({
    ended: search.ended ? true : undefined,
    error: typeof search.error === 'string' ? search.error : undefined,
  }),
  component: SignIn,
})

const security = createRoute({
  getParentRoute: () => root,
  path: '/security',
  component: lazyRouteComponent(() => import('./features/account/plain-pages'), 'Security'),
})
const privacy = createRoute({
  getParentRoute: () => root,
  path: '/privacy',
  component: lazyRouteComponent(() => import('./features/account/plain-pages'), 'Privacy'),
})

/** Everything below needs a session. The Worker checks it again on each request. */
const signedIn = createRoute({
  getParentRoute: () => root,
  id: 'signed-in',
  beforeLoad: async ({ context }) => {
    try {
      await context.queryClient.ensureQueryData(meQuery)
    } catch (error) {
      if (error instanceof ApiError && error.code === 'unauthorized') throw redirect({ to: '/sign-in' })
      throw error
    }
  },
  loader: ({ context }) => void context.queryClient.prefetchQuery(documentsQuery),
})

const home = createRoute({
  getParentRoute: () => signedIn,
  path: '/',
  beforeLoad: () => {
    throw redirect({ to: '/library', replace: true })
  },
})
const library = createRoute({
  getParentRoute: () => signedIn,
  path: '/library',
  component: lazyRouteComponent(() => import('./features/library/library-page'), 'LibraryPage'),
})
const ask = createRoute({
  getParentRoute: () => signedIn,
  path: '/documents/$documentId/ask',
  component: lazyRouteComponent(() => import('./features/ask/ask-page'), 'AskPage'),
})
const extract = createRoute({
  getParentRoute: () => signedIn,
  path: '/documents/$documentId/extract',
  component: lazyRouteComponent(() => import('./features/extract/extract-page'), 'ExtractPage'),
})

export const makeRouter = (queryClient: QueryClient) =>
  createRouter({
    routeTree: root.addChildren([
      signIn,
      security,
      privacy,
      signedIn.addChildren([home, library, ask, extract]),
    ]),
    context: { queryClient },
    defaultPreload: 'intent',
    defaultPreloadStaleTime: 0,
  })

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof makeRouter>
  }
}
