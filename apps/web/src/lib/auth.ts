const configuredApiBase = import.meta.env.VITE_API_URL;

const browserApiBase = () => {
    if (typeof window === 'undefined') return 'http://localhost:3000/api';

    const basePath = import.meta.env.BASE_URL || '/';
    if (configuredApiBase === '/api' && basePath !== '/') {
        return `${basePath.replace(/\/$/, '')}/api`;
    }

    return configuredApiBase || `${window.location.origin}/api`;
};

const API_BASE = browserApiBase();

type AuthSession = {
    user: { id: string; email: string };
    access_token: string;
    roles: string[];
};

type AuthChangeCallback = (event: string, session: AuthSession | null) => void;

let currentSession: AuthSession | null = null;
const listeners: Set<AuthChangeCallback> = new Set();

const TOKEN_KEY = 'mcc_auth_token';
const REQUIRE_CTRACK_HANDOFF = import.meta.env.VITE_REQUIRE_CTRACK_HANDOFF === 'true';
const ALLOW_TRUSTED_MODULE = import.meta.env.VITE_ALLOW_TRUSTED_MODULE === 'true';
const TRUSTED_MODULE_SESSION: AuthSession = {
    user: {
        id: '00000000-0000-0000-0000-000000000001',
        email: 'mcc-module@ctrak.local',
    },
    access_token: '',
    roles: ['ADMIN', 'APPROVER', 'ISSUER'],
};

function notifyListeners(event: string) {
    for (const cb of listeners) {
        cb(event, currentSession);
    }
}

function loadFromStorage(): AuthSession | null {
    try {
        const stored = localStorage.getItem(TOKEN_KEY);
        if (stored) {
            return JSON.parse(stored);
        }
    } catch {
        // ignore
    }
    return null;
}

function saveToStorage(session: AuthSession | null) {
    if (session) {
        localStorage.setItem(TOKEN_KEY, JSON.stringify(session));
    } else {
        localStorage.removeItem(TOKEN_KEY);
    }
}

export const auth = {
    async signInWithPassword({ email, password }: { email: string; password: string }): Promise<{ data?: AuthSession; error?: string }> {
        try {
            const res = await fetch(`${API_BASE}/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password }),
            });
            const data = await res.json();
            if (!res.ok) {
                return { error: data.error || 'Login failed' };
            }
            currentSession = {
                user: data.user,
                access_token: data.access_token,
                roles: data.roles || [],
            };
            saveToStorage(currentSession);
            notifyListeners('SIGNED_IN');
            return { data: currentSession };
        } catch (err: unknown) {
            const message = err instanceof Error ? err.message : 'Login failed';
            return { error: message };
        }
    },

    async signOut(): Promise<void> {
        currentSession = null;
        saveToStorage(null);
        notifyListeners('SIGNED_OUT');
    },

    async getSession(): Promise<{ data: { session: AuthSession | null } }> {
        if (!currentSession) {
            currentSession = loadFromStorage();
        }

        if (import.meta.env.VITE_REQUIRE_APP_LOGIN !== 'true') {
            if (currentSession?.access_token) {
                notifyListeners('SIGNED_IN');
                return { data: { session: currentSession } };
            }
            if (REQUIRE_CTRACK_HANDOFF && !ALLOW_TRUSTED_MODULE) {
                currentSession = null;
                saveToStorage(null);
                notifyListeners('SIGNED_OUT');
                return { data: { session: null } };
            }
            currentSession = TRUSTED_MODULE_SESSION;
            saveToStorage(null);
            notifyListeners('SIGNED_IN');
            return { data: { session: currentSession } };
        }

        if (currentSession) {
            try {
                const res = await fetch(`${API_BASE}/me`, {
                    headers: { Authorization: `Bearer ${currentSession.access_token}` },
                });
                if (!res.ok) {
                    currentSession = null;
                    saveToStorage(null);
                }
            } catch {
                currentSession = null;
                saveToStorage(null);
            }
        }
        return { data: { session: currentSession } };
    },

    onAuthStateChange(callback: AuthChangeCallback): { data: { subscription: { unsubscribe: () => void } } } {
        listeners.add(callback);
        return {
            data: {
                subscription: {
                    unsubscribe: () => {
                        listeners.delete(callback);
                    },
                },
            },
        };
    },

    getAccessToken(): string | null {
        return currentSession?.access_token ?? loadFromStorage()?.access_token ?? null;
    },
};

export default auth;
