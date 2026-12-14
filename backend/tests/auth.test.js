const test = require("node:test");
const assert = require("node:assert/strict");
const bcrypt = require("bcryptjs");
const express = require("express");
const jwt = require("jsonwebtoken");
const authenticate = require("../middleware/authMiddleware");
const AdminSession = require("../models/adminSessionModel");
const Admin = require("../models/adminModel");
const authRoutes = require("../routes/authRoutes");
function response() { return { statusCode: 200, body: null, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } }; }

test("JWT middleware accepts valid token and rejects missing token", async () => {
  const prior = process.env.JWT_SECRET; process.env.JWT_SECRET = "safe-test-only-secret";
  const Admin = require("../models/adminModel");
  const oldFindById = Admin.findById;
  const oldIsActive = AdminSession.isActive;
  Admin.findById = async (id) => id === 3 ? { id: 3, name: "Test Admin", email: "admin@example.test", role: "admin" } : null;
  AdminSession.isActive = async (sessionId, adminId, recordActivity) => sessionId === "test-session" && adminId === 3 && recordActivity;
  try {
    const token = jwt.sign({ id: 3, role: "admin", sid: "test-session" }, process.env.JWT_SECRET);
    const req = { headers: { authorization: `Bearer ${token}`, "x-admin-activity": "true" } }; const res = response(); let passed = false;
    await authenticate(req, res, () => { passed = true; });
    assert.equal(passed, true); assert.equal(req.admin.id, 3); assert.equal(req.admin.sessionId, "test-session");
    const denied = response(); authenticate({ headers: {} }, denied, () => assert.fail("must not pass"));
    assert.equal(denied.statusCode, 401);
    const expired = response();
    await authenticate({ headers: { authorization: `Bearer ${token}` } }, expired, () => assert.fail("idle session must not pass"));
    assert.equal(expired.statusCode, 401);
    assert.equal(expired.body.code, "SESSION_EXPIRED");
  } finally { Admin.findById = oldFindById; AdminSession.isActive = oldIsActive; if (prior === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET = prior; }
});
const authController = require("../controllers/authController");

test("login compares a mocked password hash and issues a verifiable JWT", async () => {
  const oldFind = Admin.findByEmail; const oldCreate = AdminSession.create; const oldSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = "safe-test-only-secret";
  Admin.findByEmail = async () => ({ id: 2, name: "Test Admin", email: "admin@example.test", role: "admin", password_hash: await bcrypt.hash("safe-test-password", 4) });
  let createdSession;
  AdminSession.create = async (...values) => { createdSession = values; };
  try {
    const ok = response();
    await authController.login({ body: { email: "ADMIN@example.test", password: "safe-test-password" } }, ok);
    assert.equal(ok.statusCode, 200);
    assert.equal(jwt.verify(ok.body.token, process.env.JWT_SECRET).id, 2);
    assert.equal(jwt.verify(ok.body.token, process.env.JWT_SECRET).sid, createdSession[0]);
    const denied = response();
    await authController.login({ body: { email: "admin@example.test", password: "wrong-password" } }, denied);
    assert.equal(denied.statusCode, 401);
  } finally { Admin.findByEmail = oldFind; AdminSession.create = oldCreate; if (oldSecret === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET = oldSecret; }
});

test("logout revokes the authenticated server-side session", async () => {
  const oldRevoke = AdminSession.revoke;
  let revoked;
  AdminSession.revoke = async (sessionId) => { revoked = sessionId; };
  try {
    const res = response();
    const result = await authController.logout({ admin: { sessionId: "test-session" } }, res);
    assert.equal(result, res);
    assert.equal(res.statusCode, 200);
    assert.equal(revoked, "test-session");
  } finally { AdminSession.revoke = oldRevoke; }
});

test("login, session validation, refresh, logout, and legacy-token expiry work together", async () => {
  const oldSecret = process.env.JWT_SECRET;
  const oldFindByEmail = Admin.findByEmail;
  const oldFindById = Admin.findById;
  const oldCreate = AdminSession.create;
  const oldIsActive = AdminSession.isActive;
  const oldRevoke = AdminSession.revoke;
  process.env.JWT_SECRET = "safe-test-only-secret";
  const passwordHash = await bcrypt.hash("safe-test-password", 4);
  let activeSessionId = "";
  let sessionActive = false;
  Admin.findByEmail = async () => ({ id: 7, name: "Test Admin", email: "admin@example.test", role: "admin", password_hash: passwordHash });
  Admin.findById = async (id) => id === 7 ? { id, name: "Test Admin", email: "admin@example.test", role: "admin" } : null;
  AdminSession.create = async (sessionId) => { activeSessionId = sessionId; sessionActive = true; };
  AdminSession.isActive = async (sessionId, adminId) => sessionActive && sessionId === activeSessionId && adminId === 7;
  AdminSession.revoke = async (sessionId) => { if (sessionId === activeSessionId) sessionActive = false; };

  const app = express();
  app.use(express.json());
  app.use("/api/auth", authRoutes);
  const server = app.listen(0, "127.0.0.1");
  try {
    await new Promise((resolve) => server.once("listening", resolve));
    const baseUrl = `http://127.0.0.1:${server.address().port}/api/auth`;
    const loginResponse = await fetch(`${baseUrl}/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "admin@example.test", password: "safe-test-password" }),
    });
    const login = await loginResponse.json();
    assert.equal(loginResponse.status, 200);
    const token = login.token;
    assert.equal(jwt.verify(token, process.env.JWT_SECRET).sid, activeSessionId);

    for (let attempt = 0; attempt < 2; attempt += 1) {
      const sessionResponse = await fetch(`${baseUrl}/session`, { headers: { Authorization: `Bearer ${token}` } });
      assert.equal(sessionResponse.status, 200);
      assert.equal((await sessionResponse.json()).data.id, 7);
    }

    const logoutResponse = await fetch(`${baseUrl}/logout`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(logoutResponse.status, 200);
    const expiredResponse = await fetch(`${baseUrl}/session`, { headers: { Authorization: `Bearer ${token}` } });
    assert.equal(expiredResponse.status, 401);
    assert.equal((await expiredResponse.json()).code, "SESSION_EXPIRED");

    const legacyToken = jwt.sign({ id: 7, role: "admin" }, process.env.JWT_SECRET);
    const legacyResponse = await fetch(`${baseUrl}/session`, { headers: { Authorization: `Bearer ${legacyToken}` } });
    assert.equal(legacyResponse.status, 401);
    assert.equal((await legacyResponse.json()).code, "SESSION_EXPIRED");
  } finally {
    await new Promise((resolve) => server.close(resolve));
    Admin.findByEmail = oldFindByEmail;
    Admin.findById = oldFindById;
    AdminSession.create = oldCreate;
    AdminSession.isActive = oldIsActive;
    AdminSession.revoke = oldRevoke;
    if (oldSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = oldSecret;
  }
});
