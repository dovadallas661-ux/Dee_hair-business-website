const test = require("node:test");
const assert = require("node:assert/strict");
const db = require("../config/database");
const Product = require("../models/productModel");
const ProductImage = require("../models/productImageModel");

test("product model preserves omitted archive and availability flags on update", async () => {
  const oldQuery = db.query; const oldMedia = ProductImage.getByProductId; const updateParams = [];
  const row = { id: 5, category_id: null, name: "Hair", slug: "hair", description: null, price: 15, is_featured: 1, is_sold_out: 1, is_archived: 0 };
  db.query = async (sql, params) => {
    if (sql.includes("UPDATE products")) { updateParams.push(...params); return [{ affectedRows: 1 }]; }
    if (sql.includes("SELECT") && sql.includes("products.id")) return [[row]];
    throw new Error("Unexpected mocked query");
  };
  ProductImage.getByProductId = async () => [];
  try {
    await Product.update(5, { name: "Hair", slug: "hair", price: 20 });
    assert.equal(updateParams[5], 1);
    assert.equal(updateParams[6], 1);
    assert.equal(updateParams[7], 0);
  } finally { db.query = oldQuery; ProductImage.getByProductId = oldMedia; }
});
