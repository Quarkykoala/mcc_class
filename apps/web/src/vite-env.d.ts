/// <reference types="vite/client" />

interface ImportMetaEnv {
    readonly VITE_API_URL: string
    readonly VITE_DEMO_MODE: string
    readonly VITE_DEMO_AUTO_LOGIN: string
    readonly VITE_REQUIRE_APP_LOGIN: string
    readonly VITE_REQUIRE_CTRACK_HANDOFF: string
    readonly VITE_ALLOW_TRUSTED_MODULE: string
}

interface ImportMeta {
    readonly env: ImportMetaEnv
}
