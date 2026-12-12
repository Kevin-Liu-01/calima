/**
 * A Web Worker for Node (Milestone 4 area I, the EN1 probes): `installWebWorker()` sets `globalThis.Worker` to a class
 * that runs a module worker file (`new Worker(new URL('./x.worker.js', import.meta.url), { type: 'module' })`) in a
 * worker_threads thread with `self.onmessage` / `self.postMessage`, so the probes see the page's off-thread path (the
 * forest prebake, src/world/impostors/prebake.js) instead of the in-thread fallback. Tools only; never shipped.
 */
import { Worker as NodeWorker } from 'node:worker_threads';

const BOOT = `
import { parentPort, workerData } from 'node:worker_threads';
const self = globalThis.self = globalThis;
self.postMessage = (data, transfer) => parentPort.postMessage(data, transfer);
parentPort.on('message', (data) => { if (typeof self.onmessage === 'function') self.onmessage({ data }); });
await import(workerData.url);
`;

export function installWebWorker() {
  if (typeof globalThis.Worker === 'function') return false;
  globalThis.Worker = class Worker {
    constructor(url) {
      this.onmessage = null; this.onerror = null;
      this._w = new NodeWorker(new URL(`data:text/javascript,${encodeURIComponent(BOOT)}`), { workerData: { url: String(url) } });
      this._w.on('message', (data) => this.onmessage?.({ data }));
      this._w.on('error', (e) => this.onerror?.({ message: e?.message || String(e) }));
    }
    postMessage(data, transfer) { this._w.postMessage(data, transfer); }
    terminate() { this._w.terminate(); }
  };
  return true;
}
