import path from "path"
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
    plugins: [react()],
    base: mode === 'production' ? (process.env.VITE_BASE_PATH || '/mccletters/') : '/',
    resolve: {
        alias: {
            "@": path.resolve(__dirname, "./src"),
        },
    },
    server: {
        host: true,
        allowedHosts: [
            'localhost',
            '.ngrok-free.dev'
        ],
        proxy: {
            '/api': 'http://localhost:3000'
        }
    }
}))
