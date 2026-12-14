const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const jwt = require("jsonwebtoken");
const Product = require("../models/productModel");
const ProductImage = require("../models/productImageModel");
const Admin = require("../models/adminModel");
const AdminSession = require("../models/adminSessionModel");
const imageRoutes = require("../routes/productImageRoutes");

test("authenticated JSON media POST is parsed by the mounted route", async () => {
  const oldSecret = process.env.JWT_SECRET; const oldGet = Product.getById; const oldCreate = ProductImage.create; const oldAdmin = Admin.findById; const oldSession = AdminSession.isActive;
  process.env.JWT_SECRET = "safe-test-only-secret";
  Admin.findById = async (id) => ({ id, name: "Test Admin", email: "admin@example.test", role: "admin" });
  AdminSession.isActive = async (sessionId, adminId) => sessionId === "test-session" && adminId === 1;
  Product.getById = async (id) => ({ id });
  ProductImage.create = async (media) => ({ id: 12, ...media });
  const app = express(); app.use(express.json()); app.use("/api/product-images", imageRoutes);
  const server = app.listen(0, "127.0.0.1");
  try {
    await new Promise((resolve) => server.once("listening", resolve));
    const address = server.address();
    const token = jwt.sign({ id: 1, role: "admin", sid: "test-session" }, process.env.JWT_SECRET);
    const res = await fetch(`http://127.0.0.1:${address.port}/api/product-images/8`, {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ media_type: "image", media_url: "https://res.cloudinary.com/demo/image/upload/sample.jpg" })
    });
    const body = await res.json();
    assert.equal(res.status, 201);
    assert.equal(body.data.product_id, 8);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    Product.getById = oldGet; ProductImage.create = oldCreate; Admin.findById = oldAdmin; AdminSession.isActive = oldSession;
    if (oldSecret === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET = oldSecret;
  }
});
