import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react'; // Or your framework's plugin
import path from 'path'; // Need to import 'path'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      // Map '@' to the absolute path of your 'src' directory
      '@': path.resolve(__dirname, './src'), 
    },
  },
});