const configuredApiBase = import.meta.env.VITE_API_URL;

const browserApiBase = () => {
  if (typeof window === 'undefined') return 'http://localhost:3000/api';

  const basePath = import.meta.env.BASE_URL || '/';
  if (configuredApiBase === '/api' && basePath !== '/') {
    return `${basePath.replace(/\/$/, '')}/api`;
  }

  return configuredApiBase || `${window.location.origin}/api`;
};

export const API_BASE = browserApiBase();
