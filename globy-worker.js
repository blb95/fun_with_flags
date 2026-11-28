// Worker di Globy: qui gira il modello Qwen3 (WebLLM), così la mappa resta fluida mentre ragiona.
import { WebWorkerMLCEngineHandler } from "https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.89/+esm";
const handler = new WebWorkerMLCEngineHandler();
self.onmessage = (msg) => handler.onmessage(msg);
