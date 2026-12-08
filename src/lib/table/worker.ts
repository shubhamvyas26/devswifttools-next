/// <reference lib="webworker" />
/** The table worker: parsing, tool runs and exports happen here so the page never freezes. Logic lives in engine.ts. */
import { createEngine, type Req } from './engine.ts';
import { LOADERS } from '../tools/loaders.ts';

const handle = createEngine((mod) => LOADERS[mod]());
self.onmessage = (e: MessageEvent<Req>) => { void handle(e.data, (r) => self.postMessage(r)); };
