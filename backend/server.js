require("dotenv").config();

const categoryRoutes = require("./routes/categoryRoutes");
const productRoutes = require("./routes/productRoutes");
const authRoutes = require("./routes/authRoutes");
const uploadRoutes = require("./routes/uploadRoutes");
const productImageRoutes = require("./routes/productImageRoutes");
const productVariationRoutes = require("./routes/productVariationRoutes");
const messageRoutes = require("./routes/messageRoutes");
const orderRoutes = require("./routes/orderRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const reviewRoutes = require("./routes/reviewRoutes");
const settingsRoutes = require("./routes/settingsRoutes");
const christmasRoutes = require("./routes/christmasRoutes");
const express = require("express");
const cors = require("cors");
const app = express();

const allowedOrigins = (process.env.CORS_ORIGINS || "").split(",").map((origin) => origin.trim()).filter(Boolean);
app.use(cors(allowedOrigins.length ? {
    origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
        return callback(new Error("Origin is not allowed by CORS"));
    }
} : {}));
app.use(express.json());

app.use("/api/categories", categoryRoutes);
app.use("/api/products", productRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/uploads", uploadRoutes);
app.use("/api/product-images", productImageRoutes);
app.use("/api/product-variations", productVariationRoutes);
app.use("/api/messages", messageRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/reviews", reviewRoutes);
app.use("/api/settings", settingsRoutes);
app.use("/api/christmas", christmasRoutes);

app.get("/", (_req, res) => {
    res.json({
        message: "Hair Business API is running"
    });
});

app.use((error, req, res, _next) => {
    if (error instanceof SyntaxError && error.status === 400 && "body" in error) {
        return res.status(400).json({ success: false, message: "Invalid JSON request body" });
    }
    if (error.code === "LIMIT_FILE_SIZE") {
        const message = req.baseUrl === "/api/christmas"
            ? "Christmas images must be 10 MB or smaller."
            : "File exceeds the 50 MB upload limit";
        return res.status(413).json({ success: false, message });
    }
    if (error.message === "Unsupported file type") {
        return res.status(400).json({ success: false, message: error.message });
    }
    console.error("Request failed:", error.message);
    return res.status(500).json({ success: false, message: "Request failed" });
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
