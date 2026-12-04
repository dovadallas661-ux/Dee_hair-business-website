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
  const oldProduct = Product.getById; const oldGet = ProductImage.getById; const oldDelete = ProductImage.delete; const oldCloud = cloudinary.deleteFromCloudinary;
  const calls = [];
  Product.getById = async (id) => ({ id });
  ProductImage.getById = async (id) => ({ id, product_id: 7, media_type: "video", cloudinary_public_id: "products/clip" });
  ProductImage.delete = async () => true;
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
  } finally { Product.getById = oldProduct; ProductImage.getById = oldGet; ProductImage.delete = oldDelete; cloudinary.deleteFromCloudinary = oldCloud; }
});
