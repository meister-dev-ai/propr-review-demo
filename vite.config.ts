import react from '@vitejs/plugin-react';
import type { Plugin, ViteDevServer } from 'vite';
import { defineConfig } from 'vite';
import { buildContent } from './scripts/build-content';

function contentPlugin(): Plugin {
  let isServing = false;
  let rebuildTimer: ReturnType<typeof setTimeout> | undefined;

  const rebuild = async (server?: ViteDevServer): Promise<void> => {
    await buildContent();

    server?.ws.send({ type: 'full-reload' });
  };

  return {
    name: 'content-plugin',
    async buildStart() {
      await buildContent();
    },
    configureServer(server) {
      isServing = true;
      server.watcher.add('content/**/*');

      const handleChange = (): void => {
        if (rebuildTimer) {
          clearTimeout(rebuildTimer);
        }

        rebuildTimer = setTimeout(() => {
          rebuild(server).catch((error) => {
            server.config.logger.error('Failed to rebuild content.', {
              error: error instanceof Error ? error : new Error(String(error))
            });
          });
        }, 75);
      };

      server.watcher.on('add', handleChange);
      server.watcher.on('change', handleChange);
    },
    async closeBundle() {
      if (!isServing) {
        await buildContent();
      }
    }
  };
}

export default defineConfig({
  plugins: [react(), contentPlugin()]
});
