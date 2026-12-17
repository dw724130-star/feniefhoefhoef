/**
 * CheckmatePad — Engine Client
 * Uses a module Web Worker so the iPad UI stays 60fps while AI thinks,
 * with seamless async fallback if Worker instantiation is blocked.
 */
import { chooseBotMove, evaluatePlayerMoveRank } from './engine-core.js';

class EngineClient {
  constructor() {
    this.worker = null;
    this.nextId = 1;
    this.pending = new Map();
    this.workerFailed = false;
    this._initWorker();
  }

  _initWorker() {
    try {
      const url = new URL('./engine-worker.js', import.meta.url);
      this.worker = new Worker(url, { type: 'module' });
      this.worker.onmessage = (e) => {
        const { id, ok, result, error } = e.data;
        const job = this.pending.get(id);
        if (!job) return;
        this.pending.delete(id);
        if (ok) job.resolve(result);
        else job.reject(new Error(error));
      };
      this.worker.onerror = () => {
        this.workerFailed = true;
        this.worker = null;
        // Flush pending via inline fallback
        for (const [id, job] of this.pending.entries()) {
          this.pending.delete(id);
          this._runInline(job.payload).then(job.resolve, job.reject);
        }
      };
    } catch {
      this.workerFailed = true;
      this.worker = null;
    }
  }

  _runInline(payload) {
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        try {
          if (payload.type === 'chooseMove') {
            resolve(chooseBotMove(payload.state, payload.request));
          } else {
            resolve(evaluatePlayerMoveRank(payload.state, payload.playedMove));
          }
        } catch (err) {
          reject(err);
        }
      }, 24);
    });
  }

  _dispatch(payload) {
    if (this.worker && !this.workerFailed) {
      const id = this.nextId++;
      return new Promise((resolve, reject) => {
        this.pending.set(id, { resolve, reject, payload });
        this.worker.postMessage({ id, ...payload });
      });
    }
    return this._runInline(payload);
  }

  chooseMove(state, request) {
    return this._dispatch({ type: 'chooseMove', state, request });
  }

  evaluatePlayerMove(state, playedMove) {
    return this._dispatch({ type: 'evalPlayerMove', state, playedMove });
  }
}

export const engineClient = new EngineClient();
