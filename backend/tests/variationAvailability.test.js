const test = require("node:test");
const assert = require("node:assert/strict");
const db = require("../config/database");
const Variation = require("../models/productVariationModel");

test("setAvailability updates only the availability column", async () => {
  const oldQuery = db.query;
  const oldGetById = Variation.getById;
  let sqlSeen; let paramsSeen;
  db.query = async (sql, params) => { sqlSeen = sql; paramsSeen = params; return [{ affectedRows: 1 }]; };
  Variation.getById = async (id) => ({ id, product_id: 3, is_available: false });
  try {
    const updated = await Variation.setAvailability(4, 3, false);
    assert.match(sqlSeen, /SET is_available = \? WHERE id = \? AND product_id = \?/);
    assert.deepEqual(paramsSeen, [false, 4, 3]);
    assert.equal(updated.is_available, false);
  } finally { db.query = oldQuery; Variation.getById = oldGetById; }
});
