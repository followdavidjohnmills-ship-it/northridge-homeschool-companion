import React from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import '@fontsource-variable/bricolage-grotesque'
import '@fontsource/atkinson-hyperlegible/400.css'
import '@fontsource/atkinson-hyperlegible/700.css'
import '@fontsource/playwrite-us-trad/400.css'
import './styles.css'
import './print.css'
import App from './App.jsx'
import { OWN } from './brand.js'
import { getState, replaceState } from './store.js'
import { sampleFamily } from './sample.js'

// Works offline once opened, on the standalone app only.
if (OWN && import.meta.env.PROD && 'serviceWorker' in navigator && location.protocol.startsWith('http')) addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}))

// The shareable demo build opens straight into the sample family.
if (import.meta.env.VITE_DEMO && !getState().setupDone) replaceState(sampleFamily())

createRoot(document.getElementById('root')).render(<App />)
