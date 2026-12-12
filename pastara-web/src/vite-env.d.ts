/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_MODE?: 'live' | 'mock' | string;
  readonly VITE_API_BASE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

interface Window {
  __PASTARA_ENV__?: {
    VITE_API_MODE?: 'live' | 'mock' | string;
    VITE_API_BASE_URL?: string;
  };
}
