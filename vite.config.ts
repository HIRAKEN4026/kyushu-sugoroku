import { defineConfig } from 'vite';

// Vite 設定
// - base: './' で GitHub Pages（/<repo>/ 配下）とローカルの両方で動作
// - server.host: true で同一Wi-Fiのスマホからアクセス可能
export default defineConfig({
  base: './',
  server: {
    host: true,
    port: 5173,
  },
});
