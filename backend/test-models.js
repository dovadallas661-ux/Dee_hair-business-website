
const Category = require("./models/categoryModel");
const Product = require("./models/productModel");

async function testModels() {
    try {
        const categories = await Category.getAll();
        const products = await Product.getAll();

        console.log("Category model: Working");
        console.log("Categories found:", categories.length);

        console.log("Product model: Working");
        console.log("Products found:", products.length);

    } catch (error) {
        console.error("Model test failed:", error.message);
        process.exitCode = 1;
    } finally {
        const db = require("./config/database");
        await db.end();
    }
}

testModels();
