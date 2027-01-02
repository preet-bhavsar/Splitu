import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

/**
 * Resolves repository root (containing netlify.toml) and web root (containing vite.config.ts)
 * by walking upward from the compiled function directory — independent of process.cwd().
 */
export function findProjectRoots(): { repoRoot: string | null; webRoot: string | null } {
  const startDirs = new Set<string>();
  if (typeof __dirname === 'string' && __dirname) {
    startDirs.add(__dirname);
  }
  startDirs.add(process.cwd());
  if (process.env.INIT_CWD) startDirs.add(process.env.INIT_CWD);
  if (process.env.PWD) startDirs.add(process.env.PWD);

  let repoRoot: string | null = null;
  let webRoot: string | null = null;

  for (const start of startDirs) {
    let dir = path.resolve(start);
    for (let depth = 0; depth < 10; depth++) {
      const insideNetlifyInternal = dir.split(path.sep).includes('.netlify');
      if (!insideNetlifyInternal) {
        if (
          !repoRoot &&
          existsSync(path.join(dir, 'netlify.toml')) &&
          existsSync(path.join(dir, 'package.json'))
        ) {
          repoRoot = dir;
          const candidateWeb = path.join(dir, 'web');
          if (!webRoot && existsSync(path.join(candidateWeb, 'package.json'))) {
            webRoot = candidateWeb;
          }
        }
        if (
          !webRoot &&
          existsSync(path.join(dir, 'package.json')) &&
          existsSync(path.join(dir, 'vite.config.ts'))
        ) {
          webRoot = dir;
          if (!repoRoot && existsSync(path.join(path.dirname(dir), 'netlify.toml'))) {
            repoRoot = path.dirname(dir);
          }
        }
      }
      const parent = path.dirname(dir);
      if (parent === dir) break;
      dir = parent;
    }
    if (repoRoot && webRoot) break;
  }

  return { repoRoot, webRoot };
}

function escapeRegExp(name: string): string {
  return name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Reads a server-only environment variable.
 * 1. Checks process.env first (Netlify production / injected env always wins).
 * 2. In local dev (when netlify dev runs from repo root without loading web/.env.local),
 *    reads only the requested key from web/.env.local or root .env.
 * Never logs or exposes values.
 */
export function getServerEnv(key: string): string | undefined {
  const fromProcess = process.env[key]?.trim();
  if (fromProcess) return fromProcess;

  const { repoRoot, webRoot } = findProjectRoots();
  const candidates = [
    ...(webRoot ? [path.join(webRoot, '.env.local'), path.join(webRoot, '.env')] : []),
    ...(repoRoot ? [path.join(repoRoot, '.env')] : []),
  ];

  const pattern = new RegExp(`^\\s*${escapeRegExp(key)}\\s*=\\s*(.*?)\\s*$`);
  for (const envFile of candidates) {
    if (!existsSync(envFile)) continue;
    try {
      const content = readFileSync(envFile, 'utf8');
      for (const line of content.split(/\r?\n/)) {
        const trimmedLine = line.trim();
        if (!trimmedLine || trimmedLine.startsWith('#')) continue;
        const match = line.match(pattern);
        if (!match) continue;
        let val = match[1].trim();
        if (
          (val.startsWith('"') && val.endsWith('"')) ||
          (val.startsWith("'") && val.endsWith("'"))
        ) {
          val = val.slice(1, -1).trim();
        }
        if (val) return val;
      }
    } catch {
      // Ignore unreadable file and continue checking fallbacks
    }
  }

  return undefined;
}
