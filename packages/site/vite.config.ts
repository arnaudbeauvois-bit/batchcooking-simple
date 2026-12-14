import { fileURLToPath } from 'node:url';
import preact from '@preact/preset-vite';
import { defineConfig, type Plugin } from 'vite';
import { donneesDuCatalogue } from '@batchcooking/engine';
import { chargerCatalogue, fichiersDuCatalogue } from '@batchcooking/engine/node';

/** Compile le catalogue YAML en module JSON (`virtual:catalogue`), rechargé à chaque modification. */
function catalogue(): Plugin {
  const ID = 'virtual:catalogue';
  const RESOLU = `\0${ID}`;
  const dossier = new URL('../../catalogue/', import.meta.url);
  return {
    name: 'batchcooking-catalogue',
    resolveId: (id) => (id === ID ? RESOLU : undefined),
    load(id) {
      if (id !== RESOLU) return;
      for (const f of fichiersDuCatalogue(dossier)) this.addWatchFile(fileURLToPath(f));
      return `export default ${JSON.stringify(donneesDuCatalogue(chargerCatalogue(dossier)))};`;
    },
    configureServer(server) {
      server.watcher.add(fileURLToPath(dossier));
      server.watcher.on('change', (fichier) => {
        if (!fichier.endsWith('.yaml')) return;
        const module = server.moduleGraph.getModuleById(RESOLU);
        if (module) server.moduleGraph.invalidateModule(module);
        server.ws.send({ type: 'full-reload' });
      });
    },
  };
}

export default defineConfig({
  // Chemins relatifs : le site fonctionne à la racine d'un domaine comme dans un sous-dossier.
  base: './',
  plugins: [preact(), catalogue()],
  server: { port: 5173 },
});
