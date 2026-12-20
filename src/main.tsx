import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/pixelify-sans/400.css'
import '@fontsource/pixelify-sans/600.css'
import '@fontsource/pixelify-sans/700.css'
import '@fontsource/silkscreen/400.css'
import '@fontsource/vt323/400.css'
import './styles/global.css'
import { App } from './App'

// /setup is the step-by-step guide to make your own apartment (a separate page, loaded only there)
const SetupGuide = lazy(() => import('./setup/SetupGuide'))
const isSetup = /^\/setup\/?$/.test(location.pathname)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isSetup ? (
      <Suspense fallback={null}>
        <SetupGuide />
      </Suspense>
    ) : (
      <App />
    )}
  </StrictMode>,
)
