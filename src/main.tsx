import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import './index.css'
import App from './App.tsx'
import { useSpecStore } from './spec/store.ts'

// Dev only: lets browser automation reach the same store instance the app uses.
if (import.meta.env.DEV) (window as unknown as { __specStore: typeof useSpecStore }).__specStore = useSpecStore

const queryClient = new QueryClient()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </StrictMode>,
)
