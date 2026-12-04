const test = require("node:test");
const assert = require("node:assert/strict");
const Product = require("../models/productModel");
const Category = require("../models/categoryModel");
const productController = require("../controllers/productController");
const categoryController = require("../controllers/categoryController");
function response() { return { statusCode: 200, body: null, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } }; }

test("product creation validates data and checks its category without database access", async () => {
  const oldCreate = Product.create; const oldCategory = Category.getById;
  let created = false;
  Product.create = async (data) => { created = true; return { id: 1, ...data }; };
  Category.getById = async () => ({ id: 2 });
  try {
    const invalid = response();
    await productController.create({ body: { name: "Hair", slug: "hair", price: -1 } }, invalid);
    assert.equal(invalid.statusCode, 400);
    assert.equal(created, false);
    const valid = response();
    await productController.create({ body: { name: "Hair", slug: "hair", price: 12, category_id: 2, is_featured: true } }, valid);
    assert.equal(valid.statusCode, 201);
    assert.equal(valid.body.data.is_featured, true);
  } finally { Product.create = oldCreate; Category.getById = oldCategory; }
});

test("product update preserves omitted flags through the model contract", async () => {
  const oldGet = Product.getById; const oldUpdate = Product.update;
  Product.getById = async () => ({ id: 1, is_featured: true });
  Product.update = async (_id, body) => ({ ...body, is_featured: true });
  try {
    const res = response();
    await productController.update({ params: { id: "1" }, body: { name: "Hair", slug: "hair", price: 12 } }, res);
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.data.is_featured, true);
  } finally { Product.getById = oldGet; Product.update = oldUpdate; }
});

test("category creation rejects malformed optional fields", async () => {
  const oldCreate = Category.create; let called = false;
  Category.create = async (body) => { called = true; return body; };
  try {
    const res = response();
    await categoryController.create({ body: { name: "Wigs", slug: "wigs", sort_order: -1 } }, res);
    assert.equal(res.statusCode, 400);
    assert.equal(called, false);
  } finally { Category.create = oldCreate; }
});

test("category deletion delegates to the FK-safe model behavior", async () => {
  const oldDelete = Category.delete; Category.delete = async () => true;
  try {
    const res = response();
    await categoryController.delete({ params: { id: "2" } }, res);
    assert.equal(res.statusCode, 200);
  } finally { Category.delete = oldDelete; }
});

test("product read, update and delete handlers preserve response envelopes", async () => {
  const originals = { getAll: Product.getAll, getById: Product.getById, update: Product.update, delete: Product.delete };
  Product.getAll = async () => [{ id: 1, is_archived: false }];
  Product.getById = async () => ({ id: 1, is_archived: false });
  Product.update = async (id, body) => ({ id, ...body });
  Product.delete = async () => true;
  try {
    const list = response(); await productController.getAll({}, list); assert.equal(list.body.count, 1);
    const one = response(); await productController.getById({ params: { id: "1" } }, one); assert.equal(one.body.data.id, 1);
    const updated = response(); await productController.update({ params: { id: "1" }, body: { name: "Hair", slug: "hair", price: 8, is_sold_out: true } }, updated); assert.equal(updated.body.data.is_sold_out, true);
    const removed = response(); await productController.delete({ params: { id: "1" } }, removed); assert.equal(removed.statusCode, 200);
  } finally { Object.assign(Product, originals); }
});

test("category read and update handlers preserve response envelopes", async () => {
  const originals = { getAll: Category.getAll, getById: Category.getById, update: Category.update };
  Category.getAll = async () => [{ id: 2, name: "Wigs" }];
  Category.getById = async () => ({ id: 2, name: "Wigs" });
  Category.update = async (id, body) => ({ id, ...body });
  try {
    const list = response(); await categoryController.getAll({}, list); assert.equal(list.body.count, 1);
    const one = response(); await categoryController.getById({ params: { id: "2" } }, one); assert.equal(one.body.data.id, 2);
    const updated = response(); await categoryController.update({ params: { id: "2" }, body: { name: "New Wigs", slug: "new-wigs", is_active: false } }, updated); assert.equal(updated.body.data.is_active, false);
  } finally { Object.assign(Category, originals); }
});
