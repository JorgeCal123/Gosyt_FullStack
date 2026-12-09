const rawApiUrl = (
  import.meta.env.VITE_API_BASE_URL ||
  import.meta.env.VITE_API_URL ||
  '/api'
).replace(/\/$/, '');

export const config = {
  apiBaseUrl: rawApiUrl.endsWith('/api') ? rawApiUrl : `${rawApiUrl}/api`,
};

