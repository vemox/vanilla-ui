import http from "node:http";

/**
 * A real HTTP server for upload tests (test-only; the library ships no server). It reads request bodies for real, can throttle them (so XHR upload
 * progress is observable), fails on demand, and records connections that were aborted mid-upload.
 *
 * Routes (query `delay=<ms>` pauses the request stream that long after every chunk):
 *   POST|PUT /upload       200 JSON { ok, received, filename }
 *   POST /always-fail      500 JSON { error: "Disk full" }
 *   POST /fail-once?key=K  500 on the FIRST request with that key, 200 afterwards (use a distinct key per test so tests cannot influence each other)
 */
export async function startUploadServer() {
  const stats = { requests: [], get aborted() { return this.requests.filter((r) => r.aborted).length; } };
  const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "POST, PUT, OPTIONS" };
  const server = http.createServer((req, res) => {
    if (req.method === "OPTIONS") {
      res.writeHead(204, cors);
      res.end();
      return;
    }
    const url = new URL(req.url, "http://localhost");
    const delay = Number(url.searchParams.get("delay") ?? 0);
    const record = { method: req.method, path: url.pathname, contentType: req.headers["content-type"] ?? "", received: 0, head: "", completed: false, aborted: false };
    stats.requests.push(record);
    const key = url.searchParams.get("key") ?? "";
    record.key = key;
    const sameKey = stats.requests.filter((r) => r.path === url.pathname && r.key === key).length;
    req.on("data", (chunk) => {
      if (record.head.length < 4096) record.head += chunk.toString("latin1", 0, 4096);
      record.received += chunk.length;
      if (delay > 0) {
        req.pause();
        setTimeout(() => req.resume(), delay);
      }
    });
    req.on("aborted", () => { record.aborted = true; });
    req.on("close", () => { if (!record.completed) record.aborted = true; });
    req.on("end", () => {
      record.completed = true;
      const fail = url.pathname === "/always-fail" || (url.pathname === "/fail-once" && sameKey === 1);
      const filename = /filename="([^"]*)"/.exec(record.head)?.[1] ?? null;
      res.writeHead(fail ? 500 : 200, { ...cors, "Content-Type": "application/json" });
      res.end(JSON.stringify(fail ? { error: "Disk full" } : { ok: true, received: record.received, filename }));
    });
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  return {
    url: `http://127.0.0.1:${port}`,
    stats,
    async close() {
      server.closeAllConnections?.();
      await new Promise((resolve) => server.close(resolve));
    },
  };
}
