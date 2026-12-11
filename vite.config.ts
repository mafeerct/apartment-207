import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { existsSync, readFileSync } from 'node:fs'

/**
 * `npm run dev`       → http://127.0.0.1:5173 (Spotify allows plain http only on 127.0.0.1)
 * `npm run dev:https` → https://<this computer's Wi-Fi address>:5174, to try it on your phone with Spotify
 *   (Spotify's player needs a secure page). Put a self-made certificate in certs/ (git-ignored):
 *   certs/dev-key.pem and certs/dev-cert.pem, e.g. made with mkcert.
 */
export default defineConfig(({ mode }) => {
  const https = mode === 'https' && existsSync('certs/dev-key.pem') ? { key: readFileSync('certs/dev-key.pem'), cert: readFileSync('certs/dev-cert.pem') } : undefined
  return {
    plugins: [react()],
    server: https ? { port: 5174, strictPort: true, host: true, https } : { port: 5173, strictPort: true, host: true },
  }
})
