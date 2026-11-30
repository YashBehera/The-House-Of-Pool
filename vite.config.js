import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), ['REACT_APP_', 'VITE_']);
  
  const processEnv = {};
  Object.keys(env).forEach((key) => {
    processEnv[`process.env.${key}`] = JSON.stringify(env[key]);
  });

  return {
    envPrefix: ['REACT_APP_', 'VITE_'],
    plugins: [react()],
    define: {
      ...processEnv,
      'process.env': JSON.stringify(env),
    },
    build: {
      outDir: 'build',
      chunkSizeWarningLimit: 1200,
      rollupOptions: {
        output: {
          manualChunks: {
            vendor: ['react', 'react-dom', 'react-router-dom'],
            antd: ['antd', '@ant-design/icons'],
            firebase: ['firebase/app', 'firebase/auth', 'firebase/firestore'],
          },
        },
      },
    },
    server: {
      port: 3000,
      host: true,
      open: false,
    },
  };
});
