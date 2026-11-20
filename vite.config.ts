import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Port 3000 matches "Email:FrontendBaseUrl" in the API's appsettings (used for password-reset links).
// In development every /api call is proxied to the API, so the browser only talks to this server
// and no CORS setup is needed. Change `target` if your API runs on a different address
// (see ChurchManagement.Api/Properties/launchSettings.json).
export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    proxy: {
      '/api': {
        target: 'https://localhost:7180',
        changeOrigin: true,
        secure: false // the API uses the local dev certificate
      }
    }
  }
});
