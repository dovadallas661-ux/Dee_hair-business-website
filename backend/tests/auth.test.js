const test = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");
const authenticate = require("../middleware/authMiddleware");
function response() { return { statusCode: 200, body: null, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } }; }

test("JWT middleware accepts valid token and rejects missing token", async () => {
  const prior = process.env.JWT_SECRET; process.env.JWT_SECRET = "safe-test-only-secret";
  const Admin = require("../models/adminModel");
  const oldFindById = Admin.findById;
  Admin.findById = async (id) => id === 3 ? { id: 3, name: "Test Admin", email: "admin@example.test", role: "admin" } : null;
  try {
    const token = jwt.sign({ id: 3, role: "admin" }, process.env.JWT_SECRET);
    const req = { headers: { authorization: `Bearer ${token}` } }; const res = response(); let passed = false;
    await authenticate(req, res, () => { passed = true; });
    assert.equal(passed, true); assert.equal(req.admin.id, 3);
    const denied = response(); authenticate({ headers: {} }, denied, () => assert.fail("must not pass"));
    assert.equal(denied.statusCode, 401);
  } finally { Admin.findById = oldFindById; if (prior === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET = prior; }
});
const authController = require("../controllers/authController");
const bcrypt = require("bcryptjs");
const Admin = require("../models/adminModel");

test("login compares a mocked password hash and issues a verifiable JWT", async () => {
  const oldFind = Admin.findByEmail; const oldSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = "safe-test-only-secret";
  Admin.findByEmail = async () => ({ id: 2, name: "Test Admin", email: "admin@example.test", role: "admin", password_hash: await bcrypt.hash("safe-test-password", 4) });
  try {
    const ok = response();
    await authController.login({ body: { email: "ADMIN@example.test", password: "safe-test-password" } }, ok);
    assert.equal(ok.statusCode, 200);
    assert.equal(jwt.verify(ok.body.token, process.env.JWT_SECRET).id, 2);
    const denied = response();
    await authController.login({ body: { email: "admin@example.test", password: "wrong-password" } }, denied);
    assert.equal(denied.statusCode, 401);
  } finally { Admin.findByEmail = oldFind; if (oldSecret === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET = oldSecret; }
});
