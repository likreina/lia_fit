// Собирает расчёты сайта в один файл для приложения: native-ios/App/Resources/core.js (в репозиторий не входит).
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';

export const bundle = async outfile => build({entryPoints: [fileURLToPath(new URL('core/entry.js', import.meta.url))],
  bundle: true, format: 'iife', target: 'es2022', charset: 'utf8', outfile, legalComments: 'none', logLevel: 'warning'});

if (process.argv[1] === fileURLToPath(import.meta.url)) await bundle(fileURLToPath(new URL('App/Resources/core.js', import.meta.url)));
