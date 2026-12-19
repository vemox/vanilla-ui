export default {
  Terminal: { d: "A command line for your own commands: history, completion, streaming and cancellation. Not a shell.",
    o: `{ title: "demo", welcome: "Type help and press Enter.", commands: { version: { description: "Show the version", run: () => "1.0.0" }, hello: { description: "Greet someone", usage: "hello <name>", run: ({ args }) => "Hello " + (args[0] ?? "world") } } }`,
    a: `const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));\nmount.append(Terminal({ title: "deploy", height: "20rem", welcome: "Try: deploy api, tail, services, fail", commands: {\n  deploy: { description: "Deploy a service", complete: () => ["api", "worker"], run: async ({ args, progress, signal }) => {\n    for (let step = 1; step <= 10 && !signal.aborted; step++) { progress(step / 10, args[0]); await wait(150); }\n    return "Done.";\n  } },\n  tail: { description: "Follow the log, Ctrl+C stops", run: ({ signal }) => (async function* () { for (let n = 1; !signal.aborted; n++) { yield "line " + n + "\\\\n"; await wait(300); } })() },\n  services: { description: "List services", run: () => [{ name: "api", status: "up" }, { name: "worker", status: "down" }] },\n  fail: () => { throw new Error("Connection refused"); },\n} }));`,
    k: ["Enter: run", "Up / Down: history", "Tab: complete (on an empty line Tab leaves)", "Ctrl + C: stop the running command", "Ctrl + L: clear"],
    x: "Output is a log region that announces new lines; the input is a labelled text field. Commands run only if you register them; nothing is evaluated and output is inserted as text.", r: ["LogViewer", "CodeEditor", "parseCommandLine"] },
  LogViewer: { d: "A live log: thousands of rows, search, severity filter, pause, follow and export.",
    o: `{ label: "Server log", height: 240, entries: [{ message: "Server started", source: "api", time: Date.now() }, { level: "warn", message: "Disk 85% full", source: "api", data: { free: "3 GB" } }, { level: "error", message: "Upstream timed out", source: "worker", data: { status: 504 } }] }`,
    a: `const log = LogViewer({ label: "Requests", height: 220, maxEntries: 500, onSelect: (entry) => console.info(entry.message) });\nlet n = 0;\nconst timer = setInterval(() => { if (!log.isConnected) return clearInterval(timer); n += 1; log.append({ time: Date.now(), level: n % 9 === 0 ? "error" : "info", message: "Request " + n }); }, 500);\nmount.append(log);`,
    k: ["Up / Down in the list: select an entry", "Escape: close the details"], x: "Rows keep their position in the set; counts and pause state are announced.", r: ["Terminal", "VirtualList", "DataTable"] },
  EnvironmentVariableEditor: { d: "Edit environment variables with masked secrets, validation and .env import and export.",
    o: `{ label: "Environment", variables: [{ key: "NODE_ENV", value: "production" }, { key: "API_TOKEN", value: "example-token" }, { key: "DATABASE_URL", value: null }] }`,
    a: `const editor = EnvironmentVariableEditor({ label: "Deploy settings", isSecret: (key) => key.startsWith("SECRET_"), variables: [{ key: "REGION", value: "eu" }, { key: "SECRET_SIGNING", value: null, secret: true }], onChange: (variables, valid) => console.info(variables.length, valid), onExport: (text) => toast({ title: "Exported", description: text }) });\nmount.append(editor);`,
    x: "Every field is named after its variable; problems are tied to the name field. Secrets are masked and left out of exports unless asked for. A null value means the secret was never sent to the browser.", r: ["PasswordInput", "DataInspector"] },
  DataInspector: { d: "Explore nested data, search it, copy paths and edit it without mutating the original.",
    o: `{ label: "Response", data: { service: "api", replicas: 3, healthy: true, tags: ["edge", "eu"], limits: { cpu: "500m", memory: null } } }`,
    a: `mount.append(DataInspector({ label: "Settings", editable: true, expandDepth: 2, data: { theme: "dark", retries: 2, hosts: ["a.internal", "b.internal"] }, onChange: (data, change) => console.info(change.type, change.path.join(".")) }));`,
    k: ["Tab: between values and actions", "Enter: edit or save", "Escape: cancel an edit"], x: "Disclosure buttons expose their state; values are named by their key.", r: ["JsonViewer", "KeyValue"] },
  Trace: { d: "The steps an agent took: title, status, duration, details and nested steps.",
    o: `{ steps: [{ title: "Read the request", status: "done", duration: "0.4 s" }, { title: "Search the docs", status: "running" }, { title: "Write the answer", status: "pending" }] }`,
    a: `const trace = Trace({ label: "Fix the failing test", steps: [
  { id: "read", title: "Read the failing test", status: "done", duration: "0.8 s", body: "tests/cart.test.js expects totals in cents." },
  { id: "find", title: "Find the cause", status: "done", duration: "2.1 s", steps: [
    { title: "Search for formatPrice", status: "done", duration: "0.3 s" },
    { title: "Open src/cart.js", status: "done", duration: "0.2 s" },
  ] },
  { id: "fix", title: "Change the rounding", status: "running" },
  { id: "test", title: "Run the test suite", status: "pending" },
] });
const step = Button({ label: "Next step", variant: "outline", onClick: () => {
  trace.setStep("fix", { status: "done", duration: "1.6 s", body: "Math.round on cents instead of on euros." });
  trace.setStep("test", { status: "error", duration: "6.4 s", body: "1 of 212 tests failed: checkout total with a coupon." });
} });
mount.append(trace, step);`,
    k: ["Tab: to each step that has details", "Enter / Space: open or close it"],
    x: "An ordered list (nested for sub-steps). Each status has its own icon shape and a word (Pending, Running, Done, Failed), so colour is never the only signal. Expandable steps are buttons with aria-expanded and aria-controls.",
    r: ["Timeline", "Accordion", "LogViewer"] },
};
