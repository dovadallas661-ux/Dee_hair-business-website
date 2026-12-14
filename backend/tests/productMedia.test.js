const test = require("node:test");
const assert = require("node:assert/strict");
const Product = require("../models/productModel");
const ProductImage = require("../models/productImageModel");
const cloudinary = require("../services/cloudinaryService");
const controller = require("../controllers/productImageController");
function response() { return { statusCode: 200, body: null, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } }; }

test("media attachment rejects missing body and creates media using mocked models", async () => {
  const oldProduct = Product.getById; const oldCreate = ProductImage.create;
  let createdCount = 0;
  Product.getById = async () => ({ id: 7 }); ProductImage.create = async (row) => { createdCount++; return { id: 9, ...row }; };
  try {
    const missing = response();
    await controller.addMedia({ params: { productId: "7" } }, missing);
    assert.equal(missing.statusCode, 400);
    const created = response();
    await controller.addMedia({ params: { productId: "7" }, body: { media_type: "video", media_url: "https://res.cloudinary.com/demo/video/upload/products/sample.mp4", cloudinary_public_id: "products/sample" } }, created);
    assert.equal(created.statusCode, 201);
    assert.equal(created.body.data.media_type, "video");
    const mismatch = response();
    await controller.addMedia({ params: { productId: "7" }, body: { media_type: "image", media_url: "https://res.cloudinary.com/demo/video/upload/products/clip.mp4", cloudinary_public_id: "products/clip" } }, mismatch);
    assert.equal(mismatch.statusCode, 400);
    assert.equal(createdCount, 1);
  } finally { Product.getById = oldProduct; ProductImage.create = oldCreate; }
});

test("media deletion uses stored ID and resource type only after record lookup", async () => {
  const oldProduct = Product.getById; const oldGet = ProductImage.getById; const oldDelete = ProductImage.delete; const oldCount = ProductImage.countByCloudinaryPublicId; const oldCloud = cloudinary.deleteFromCloudinary;
  const calls = [];
  Product.getById = async (id) => ({ id });
  ProductImage.getById = async (id) => ({ id, product_id: 7, media_type: "video", cloudinary_public_id: "products/clip" });
  ProductImage.delete = async () => true;
  ProductImage.countByCloudinaryPublicId = async () => 0;
  cloudinary.deleteFromCloudinary = async (...args) => { calls.push(args); return { result: "ok" }; };
  try {
    const res = response();
    await controller.deleteMedia({ params: { id: "9" } }, res);
    assert.equal(res.statusCode, 200);
    assert.deepEqual(calls, [["products/clip", "video"]]);
    const invalid = response();
    await controller.deleteMedia({ params: { id: "nope" } }, invalid);
    assert.equal(invalid.statusCode, 400);
    assert.equal(calls.length, 1);
  } finally { Product.getById = oldProduct; ProductImage.getById = oldGet; ProductImage.delete = oldDelete; ProductImage.countByCloudinaryPublicId = oldCount; cloudinary.deleteFromCloudinary = oldCloud; }
});

test("media metadata can be edited without changing its stored URL", async () => {
  const oldGet = ProductImage.getById; const oldUpdate = ProductImage.updateMetadata;
  let update;
  ProductImage.getById = async (id) => ({ id, alt_text: "old title", sort_order: 2 });
  ProductImage.updateMetadata = async (id, fields) => { update = { id, fields }; return { id, ...fields, media_url: "https://res.cloudinary.com/demo/video/upload/clip.mp4" }; };
  try {
    const res = response();
    await controller.updateMedia({ params: { id: "9" }, body: { alt_text: "New title" } }, res);
    assert.equal(res.statusCode, 200);
    assert.deepEqual(update, { id: "9", fields: { alt_text: "New title", sort_order: 2 } });
    assert.match(res.body.data.media_url, /clip\.mp4$/);
  } finally { ProductImage.getById = oldGet; ProductImage.updateMetadata = oldUpdate; }
});

test("media order updates require every media ID and a valid product", async () => {
  const oldProduct = Product.getById; const oldReorder = ProductImage.reorderForProduct;
  let order;
  Product.getById = async (id) => ({ id });
  ProductImage.reorderForProduct = async (id, ids) => { order = { id, ids }; };
  try {
    const res = response();
    await controller.reorder({ params: { productId: "7" }, body: { media_ids: [4, 2, 9] } }, res);
    assert.equal(res.statusCode, 200);
    assert.deepEqual(order, { id: 7, ids: [4, 2, 9] });
    const invalid = response();
    await controller.reorder({ params: { productId: "7" }, body: { media_ids: [4, 4] } }, invalid);
    assert.equal(invalid.statusCode, 400);
  } finally { Product.getById = oldProduct; ProductImage.reorderForProduct = oldReorder; }
});
