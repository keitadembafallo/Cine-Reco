import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  base: './', // chemins relatifs : le site marche aussi sous https://…github.io/Cine-Reco/
  plugins: [react(), tailwindcss()],
})
