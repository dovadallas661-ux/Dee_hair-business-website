const test = require("node:test");
const assert = require("node:assert/strict");
const Product = require("../models/productModel");
const Variation = require("../models/productVariationModel");
const controller = require("../controllers/productVariationController");

function response() {
  return { statusCode: 200, body: null, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } };
}

test("variation creation validates input and uses mocked models", async () => {
  const oldProduct = Product.getById;
  const oldCreate = Variation.create;
  Product.getById = async () => ({ id: 3 });
  Variation.create = async (data) => ({ id: 4, ...data });
  try {
    const res = response();
    await controller.create({ params: { productId: "3" }, body: { variation_name: "Length", variation_value: "14 inch", price_adjustment: 10, is_available: true } }, res);
    assert.equal(res.statusCode, 201);
    assert.equal(res.body.data.variation_value, "14 inch");
    const bad = response();
    await controller.create({ params: { productId: "3" }, body: { variation_name: "", variation_value: "14 inch" } }, bad);
    assert.equal(bad.statusCode, 400);
  } finally { Product.getById = oldProduct; Variation.create = oldCreate; }
});

test("variation update enforces product association and availability boolean", async () => {
  const oldGet = Variation.getById;
  const oldUpdate = Variation.update;
  Variation.getById = async () => ({ id: 4, product_id: 3 });
  Variation.update = async (id, productId, data) => ({ id, product_id: productId, ...data });
  try {
    const res = response();
    await controller.update({ params: { productId: "3", id: "4" }, body: { variation_name: "Length", variation_value: "16 inch", price_adjustment: -2, is_available: false } }, res);
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.data.is_available, false);
    const invalid = response();
    await controller.update({ params: { productId: "3", id: "4" }, body: { variation_name: "Length", variation_value: "16 inch", price_adjustment: 0, is_available: "false" } }, invalid);
    assert.equal(invalid.statusCode, 400);
  } finally { Variation.getById = oldGet; Variation.update = oldUpdate; }
});

test("variation retrieval and deletion scope to the requested product", async () => {
  const oldGet = Product.getById; const oldList = Variation.getByProductId; const oldDelete = Variation.delete;
  Product.getById = async () => ({ id: 3 }); Variation.getByProductId = async () => [{ id: 4, product_id: 3 }]; Variation.delete = async () => true;
  try {
    const list = response(); await controller.getAll({ params: { productId: "3" } }, list); assert.equal(list.body.data[0].product_id, 3);
    const deleted = response(); await controller.delete({ params: { productId: "3", id: "4" } }, deleted); assert.equal(deleted.statusCode, 200);
  } finally { Product.getById = oldGet; Variation.getByProductId = oldList; Variation.delete = oldDelete; }
});

test("availability handler validates IDs and boolean, checks ownership, and returns the updated variation", async () => {
  const oldGet = Variation.getById;
  const oldSet = Variation.setAvailability;
  Variation.getById = async () => ({ id: 4, product_id: 3 });
  let changed;
  Variation.setAvailability = async (id, productId, available) => {
    changed = { id, product_id: Number(productId), is_available: available };
    return changed;
  };
  try {
    const updated = response();
    await controller.setAvailability({ params: { productId: "3", id: "4" }, body: { is_available: false } }, updated);
    assert.equal(updated.statusCode, 200);
    assert.equal(updated.body.data.is_available, false);
    assert.deepEqual(changed, { id: "4", product_id: 3, is_available: false });

    const invalidBody = response();
    await controller.setAvailability({ params: { productId: "3", id: "4" }, body: { is_available: "false" } }, invalidBody);
    assert.equal(invalidBody.statusCode, 400);

    const invalidId = response();
    await controller.setAvailability({ params: { productId: "x", id: "4" }, body: { is_available: true } }, invalidId);
    assert.equal(invalidId.statusCode, 400);

    Variation.getById = async () => ({ id: 4, product_id: 9 });
    const wrongProduct = response();
    await controller.setAvailability({ params: { productId: "3", id: "4" }, body: { is_available: true } }, wrongProduct);
    assert.equal(wrongProduct.statusCode, 404);
  } finally { Variation.getById = oldGet; Variation.setAvailability = oldSet; }
});
