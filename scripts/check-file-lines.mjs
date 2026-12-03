import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const limit = 350;
const codeFile = /\.(?:[cm]?[jt]s|[jt]sx)$/i;

function git(...args) {
  return execFileSync('git', args, {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
  });
}

function lines(text) {
  return text === '' ? 0 : text.split(/\r\n|\n|\r/).length - Number(/[\r\n]$/.test(text));
}

const tracked = new Set(git('ls-tree', '-r', '--name-only', '-z', 'HEAD').split('\0'));
const paths = new Set(git('ls-files', '-z', '--cached', '--others', '--exclude-standard').split('\0'));
let checked = 0;
let failures = 0;

for (const path of paths) {
  if (!codeFile.test(path)) continue;

  let text;
  try {
    text = readFileSync(join(root, path), 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') continue;
    throw error;
  }

  checked++;
  const current = lines(text);
  if (current <= limit) continue;

  const previous = tracked.has(path) ? lines(git('show', `HEAD:${path}`)) : 0;
  const allowed = Math.max(limit, previous);
  if (current > allowed) {
    failures++;
    console.error(`${path}: ${current} líneas (máximo ${allowed}${previous > limit ? ' para este archivo existente' : ''})`);
  }
}

if (failures) {
  console.error(`${failures} archivo(s) exceden su límite. Divide por responsabilidad.`);
  process.exitCode = 1;
} else {
  console.log(`${checked} archivos JS/TS verificados. Límite: ${limit} líneas para archivos nuevos; los archivos por encima de ese límite en HEAD no pueden crecer.`);
}
