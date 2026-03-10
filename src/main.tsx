import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import { AuthProvider } from './context/AuthContext'
import './index.css'

// Capacitor: wait for device ready before rendering
// This is a no-op in the browser
import { Capacitor } from '@capacitor/core'

async function main() {
  if (Capacitor.isNativePlatform()) {
    // On native platforms, wait for deviceready equivalent
    await new Promise<void>((resolve) => {
      document.addEventListener('deviceready', () => resolve(), { once: true })
      // Fallback if already ready
      setTimeout(resolve, 100)
    })
  }

  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <BrowserRouter>
        <AuthProvider>
          <App />
        </AuthProvider>
      </BrowserRouter>
    </React.StrictMode>,
  )
}

main()
