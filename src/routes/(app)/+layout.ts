// Disable SSR for all authenticated (app) routes
// These routes require browser-only features (localStorage for auth)
// and have no SEO value since they're behind authentication
export const ssr = false;
