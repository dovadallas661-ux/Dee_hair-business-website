const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const upload = require("../middleware/uploadMiddleware");

test("upload middleware rejects unsupported file types with a controlled client error", async () => {
  const app = express();
  app.post("/upload", upload.single("file"), (_req, res) => res.json({ success: true }));
  app.use((error, _req, res, _next) => res.status(error.message === "Unsupported file type" ? 400 : 500).json({ success: false }));
  const server = app.listen(0, "127.0.0.1");
  try {
    await new Promise((resolve) => server.once("listening", resolve));
    const form = new FormData(); form.append("file", new Blob(["text"], { type: "text/plain" }), "notes.txt");
    const res = await fetch(`http://127.0.0.1:${server.address().port}/upload`, { method: "POST", body: form });
    assert.equal(res.status, 400);
  } finally { await new Promise((resolve) => server.close(resolve)); }
});
