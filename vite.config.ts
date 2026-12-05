import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({plugins:[react(),{name:'development-csp',transformIndexHtml(html,context){return context.server?html.replace(/<meta http-equiv="Content-Security-Policy"[^>]*\/>/,''):html;}}],base:'./'});
