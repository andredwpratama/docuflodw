import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from '@tanstack/react-router'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ApiError } from './api/client'
import { makeRouter } from './router'
import './styles.css'

/** A session that ended while the app was open leads back to the sign-in page. */
function onError(error: unknown) {
  if (!(error instanceof ApiError) || error.code !== 'unauthorized') return
  const { pathname } = router.state.location
  if (pathname === '/sign-in' || router.state.status === 'pending') return
  queryClient.clear()
  void router.navigate({ to: '/sign-in', search: { ended: true } })
}

const queryClient = new QueryClient({
  queryCache: new QueryCache({ onError }),
  mutationCache: new MutationCache({ onError }),
  defaultOptions: {
    queries: {
      retry: (count, error) =>
        count < 2 && error instanceof ApiError && ['offline', 'server'].includes(error.code),
    },
    // Report a lost connection at once instead of waiting for it.
    mutations: { networkMode: 'always' },
  },
})
const router = makeRouter(queryClient)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
)
