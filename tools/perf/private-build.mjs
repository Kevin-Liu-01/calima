/**
 * A built game that no other lane can change under a running row (M4 w0c fix round).
 *
 * WHY: four lanes share one working tree, and each runs `npx vite build` before it commits. That build empties the
 * tree's dist/ folder and writes new file names. A row that serves dist/ with `vite preview` then asks for files that
 * are gone: at da4d6e02 the region-hitch run's first crossing loaded the Malpais (1.58 MB), the lanes committed
 * fe998ea9..4cdbc77a three minutes in, and every later Malpais load got 404s (0 bytes, the region "failed"), so 3 of 8
 * crossings failed for a reason that had nothing to do with the game.
 *
 * WHAT: each row builds into its own folder beside the tree (`<parent of the tree>/dist-<port>`, never inside the
 * repo) and serves that folder. Only a row on the same port can write it, and a port runs one row at a time.
 *
 *   import { buildPrivate, previewArgs, distStamp, treeState } from './private-build.mjs';
 *   const out = buildPrivate({ repo: REPO, port: PORT, skip: args.includes('--skip-build') });
 *   spawn('nice', ['-n', '10', 'npx', ...previewArgs(out), '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], ...)
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

/** The row's own build folder: beside the tree, named by the port (one row per port at a time). */
export function privateDist(repo, port) {
  if (!Number.isInteger(Number(port))) throw new Error(`private-build: port '${port}' is not a number`);
  const dir = path.join(path.dirname(path.resolve(repo)), `dist-${port}`);
  if (dir.startsWith(path.resolve(repo) + path.sep)) throw new Error(`private-build: ${dir} is inside the repo`);
  return dir;
}

/**
 * Builds the game at `repo` into its private folder (emptied first by Vite itself) and returns the folder.
 * `skip`: reuse the last build in that folder (an error if there is none; the shared dist/ is never used).
 */
export function buildPrivate({ repo, port, skip = false, log = console.log }) {
  const out = privateDist(repo, port);
  if (skip) {
    if (!existsSync(path.join(out, 'index.html'))) throw new Error(`private-build: --skip-build, but ${out} holds no build`);
    log(`private build: reusing ${out}`);
    return out;
  }
  log(`private build: vite build into ${out}`);
  execFileSync('nice', ['-n', '10', 'npx', 'vite', 'build', '--outDir', out, '--emptyOutDir', '--logLevel', 'error'], { cwd: repo, stdio: 'inherit' });
  return out;
}

/** `vite preview` of the private folder (pass after 'npx'). */
export const previewArgs = (out) => ['vite', 'preview', '--outDir', out];

/** A fingerprint of a build: its index.html (which names every hashed entry file). Read at the start and the end. */
export function distStamp(out) {
  try { return createHash('sha256').update(readFileSync(path.join(out, 'index.html'))).digest('hex').slice(0, 16); } catch { return null; }
}

/**
 * Is the tree a clean commit? Tracked files changed (untracked files are other lanes' scratch and are listed apart).
 * `clean` is true only when no tracked file differs from the commit.
 */
export function treeState(repo) {
  const git = (...a) => { try { return execFileSync('git', ['-C', repo, ...a], { encoding: 'utf8' }); } catch { return null; } };
  const st = git('status', '--porcelain', '--untracked-files=no');
  if (st == null) return { clean: false, changed: null, why: 'git status failed' };
  const changed = st.split('\n').filter(Boolean).map((l) => l.slice(3));
  return { clean: changed.length === 0, changed: changed.length, files: changed.slice(0, 20), via: process.env.CLEAN_TREE ? 'tools/perf/clean-measure.sh' : 'in place' };
}
