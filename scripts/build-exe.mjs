import { execSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

console.log('[1/2] Compilando aplicativo web (vite build)...');
execSync('npm run build', { cwd: rootDir, stdio: 'inherit' });

console.log('[2/2] Empacotando Modo-Jogo-RTX.exe com electron-builder...');
const { build, Platform } = await import('electron-builder');

await build({
  targets: Platform.WINDOWS.createTarget(),
  projectDir: rootDir,
  config: {
    appId: 'com.modojogortx.app',
    productName: 'Modo Jogo RTX',
    extraMetadata: {
      main: 'electron/main.cjs',
    },
    directories: {
      output: 'release',
    },
    files: [
      'dist/**/*',
      'electron/**/*',
      'package.json',
      '!**/node_modules/**',
    ],
    win: {
      target: [
        {
          target: 'portable',
          arch: ['x64'],
        },
      ],
    },
    portable: {
      artifactName: 'Modo-Jogo-RTX.exe',
    },
    asar: true,
  },
});

console.log('[OK] Build concluido: release\\Modo-Jogo-RTX.exe');
