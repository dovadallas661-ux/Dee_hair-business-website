const test = require("node:test");
const assert = require("node:assert/strict");
const Christmas = require("../models/christmasModel");
const cloudinaryService = require("../services/cloudinaryService");
const cloudinary = require("../config/cloudinary");
const controller = require("../controllers/christmasController");

function response() {
    return {
        statusCode: 200,
        body: null,
        status(code) { this.statusCode = code; return this; },
        json(body) { this.body = body; return this; },
    };
}

function config(overrides = {}) {
    return {
        is_enabled: false,
        announcement: "",
        zones: {
            zone1: Array(10).fill(null),
            zone2: Array(10).fill(null),
            zone3: Array(10).fill(null),
        },
        ...overrides,
    };
}

test("public Christmas endpoint hides saved zones when mode is disabled", async () => {
    const oldGet = Christmas.get;
    Christmas.get = async () => config({
        zones: { ...config().zones, zone1: [{ url: "https://images.example.test/x.jpg" }, ...Array(9).fill(null)] },
    });
    try {
        const res = response();
        await controller.public({}, res);
        assert.equal(res.body.data.is_enabled, false);
        assert.ok(res.body.data.zones.zone1.every((image) => image === null));
    } finally {
        Christmas.get = oldGet;
    }
});

test("Christmas configuration requires exactly thirty valid HTTPS image slots", async () => {
    const oldGet = Christmas.get;
    const oldSave = Christmas.save;
    const oldList = Christmas.listUploads;
    let saved = null;
    Christmas.get = async () => config();
    Christmas.save = async (value) => { saved = value; return value; };
    Christmas.listUploads = async () => [];
    try {
        const invalid = response();
        await controller.update({ body: { is_enabled: true, zones: { zone1: [], zone2: [], zone3: [] } } }, invalid);
        assert.equal(invalid.statusCode, 400);
        assert.equal(saved, null);

        const valid = config({ is_enabled: true });
        valid.zones.zone1[0] = { url: "https://images.example.test/photo.webp" };
        const accepted = response();
        await controller.update({ body: valid }, accepted);
        assert.equal(accepted.statusCode, 200);
        assert.equal(saved.zones.zone1[0].url, "https://images.example.test/photo.webp");

        const badUrl = config({ is_enabled: true });
        badUrl.zones.zone2[0] = { url: "javascript:alert(1)" };
        const rejected = response();
        await controller.update({ body: badUrl }, rejected);
        assert.equal(rejected.statusCode, 400);
    } finally {
        Christmas.get = oldGet;
        Christmas.save = oldSave;
        Christmas.listUploads = oldList;
    }
});

test("clearing Christmas content never deletes a Cloudinary image shared by products", async () => {
    const oldGet = Christmas.get;
    const oldClear = Christmas.clear;
    const oldUsed = Christmas.isUsedElsewhere;
    const oldList = Christmas.listUploads;
    const oldForget = Christmas.forgetUpload;
    const oldDelete = cloudinaryService.deleteFromCloudinary;
    let deleted = 0;
    Christmas.get = async () => config({
        zones: {
            ...config().zones,
            zone1: [{ url: "https://res.cloudinary.com/demo/image/upload/hair-business/products/shared.jpg", public_id: "hair-business/products/shared" }, ...Array(9).fill(null)],
        },
    });
    Christmas.clear = async () => {};
    Christmas.isUsedElsewhere = async () => true;
    Christmas.listUploads = async () => [];
    Christmas.forgetUpload = async () => {};
    cloudinaryService.deleteFromCloudinary = async () => { deleted += 1; return { result: "ok" }; };
    try {
        const res = response();
        await controller.clear({}, res);
        assert.equal(res.statusCode, 200);
        assert.equal(res.body.success, true);
        assert.equal(deleted, 0);
    } finally {
        Christmas.get = oldGet;
        Christmas.clear = oldClear;
        Christmas.isUsedElsewhere = oldUsed;
        Christmas.listUploads = oldList;
        Christmas.forgetUpload = oldForget;
        cloudinaryService.deleteFromCloudinary = oldDelete;
    }
});

test("disabling Christmas Mode preserves saved zones and does not delete assets", async () => {
    const oldGet = Christmas.get;
    const oldSave = Christmas.save;
    const oldList = Christmas.listUploads;
    const oldRegistered = Christmas.isRegisteredUpload;
    const oldDelete = cloudinaryService.deleteFromCloudinary;
    const savedImage = {
        url: "https://res.cloudinary.com/demo/image/upload/v1/hair-business/products/seasonal1.jpg",
        public_id: "hair-business/products/seasonal1",
    };
    const previous = config({ is_enabled: true, zones: { ...config().zones, zone1: [savedImage, ...Array(9).fill(null)] } });
    let updated = null;
    let deleted = 0;
    Christmas.get = async () => previous;
    Christmas.save = async (value) => { updated = value; return value; };
    Christmas.listUploads = async () => [{ public_id: savedImage.public_id }];
    Christmas.isRegisteredUpload = async () => true;
    cloudinaryService.deleteFromCloudinary = async () => { deleted += 1; return { result: "ok" }; };
    try {
        const next = { ...previous, is_enabled: false };
        const res = response();
        await controller.update({ body: next }, res);
        assert.equal(res.statusCode, 200);
        assert.equal(updated.is_enabled, false);
        assert.equal(updated.zones.zone1[0].public_id, savedImage.public_id);
        assert.equal(deleted, 0);
    } finally {
        Christmas.get = oldGet;
        Christmas.save = oldSave;
        Christmas.listUploads = oldList;
        Christmas.isRegisteredUpload = oldRegistered;
        cloudinaryService.deleteFromCloudinary = oldDelete;
    }
});

test("Christmas uploads go to the existing Cloudinary account's dedicated folder", async () => {
    const oldUploadStream = cloudinary.uploader.upload_stream;
    let uploadOptions;
    cloudinary.uploader.upload_stream = (options, callback) => {
        uploadOptions = options;
        return {
            end(buffer) {
                assert.deepEqual(buffer, Buffer.from("image"));
                callback(null, {
                    secure_url: "https://res.cloudinary.com/demo/image/upload/v1/hair-business/christmas/test_image.png",
                    public_id: "hair-business/christmas/test_image",
                    resource_type: "image",
                });
            },
        };
    };
    try {
        const result = await cloudinaryService.uploadChristmasImage({ buffer: Buffer.from("image") });
        assert.equal(uploadOptions.folder, "hair-business/christmas");
        assert.equal(uploadOptions.resource_type, "image");
        assert.match(result.url, /^https:\/\//);
    } finally {
        cloudinary.uploader.upload_stream = oldUploadStream;
    }
});

test("Christmas image upload validates and saves the Cloudinary asset to the selected slot", async () => {
    const oldGet = Christmas.get;
    const oldAttach = Christmas.attachUpload;
    const oldList = Christmas.listUploads;
    const oldUsed = Christmas.isUsedElsewhere;
    const oldDelete = cloudinaryService.deleteFromCloudinary;
    const oldUpload = cloudinaryService.uploadChristmasImage;
    const previous = config();
    const savedImage = {
        url: "https://res.cloudinary.com/demo/image/upload/v1/hair-business/christmas/new_image.png",
        public_id: "hair-business/christmas/new_image",
    };
    const saved = config({
        zones: { ...config().zones, zone2: [null, null, null, null, savedImage, ...Array(5).fill(null)] },
    });
    const attached = [];
    const deleted = [];
    Christmas.get = async () => previous;
    Christmas.attachUpload = async (...args) => { attached.push(args); return saved; };
    Christmas.listUploads = async () => [{ public_id: savedImage.public_id }];
    Christmas.isUsedElsewhere = async () => false;
    cloudinaryService.deleteFromCloudinary = async (publicId) => { deleted.push(publicId); return { result: "ok" }; };
    cloudinaryService.uploadChristmasImage = async () => ({ ...savedImage, resource_type: "image" });
    try {
        const res = response();
        await controller.upload({
            body: { zone: "zone2", slot: "4" },
            file: { mimetype: "image/png", size: 20, buffer: Buffer.from("image") },
        }, res);
        assert.equal(res.statusCode, 201);
        assert.deepEqual(attached, [[savedImage.public_id, savedImage.url, "zone2", 4]]);
        assert.equal(res.body.data.public_id, savedImage.public_id);

        const invalid = response();
        await controller.upload({
            body: { zone: "zone9", slot: "4" },
            file: { mimetype: "image/png", size: 20, buffer: Buffer.from("image") },
        }, invalid);
        assert.equal(invalid.statusCode, 400);
        assert.equal(attached.length, 1);
        assert.deepEqual(deleted, []);
    } finally {
        Christmas.get = oldGet;
        Christmas.attachUpload = oldAttach;
        Christmas.listUploads = oldList;
        Christmas.isUsedElsewhere = oldUsed;
        cloudinaryService.deleteFromCloudinary = oldDelete;
        cloudinaryService.uploadChristmasImage = oldUpload;
    }
});

test("replacing a Christmas slot deletes only the unshared old seasonal upload", async () => {
    const oldGet = Christmas.get;
    const oldAttach = Christmas.attachUpload;
    const oldList = Christmas.listUploads;
    const oldUsed = Christmas.isUsedElsewhere;
    const oldDelete = cloudinaryService.deleteFromCloudinary;
    const oldUpload = cloudinaryService.uploadChristmasImage;
    const oldImage = {
        url: "https://res.cloudinary.com/demo/image/upload/v1/hair-business/christmas/old_image.png",
        public_id: "hair-business/christmas/old_image",
    };
    const newImage = {
        url: "https://res.cloudinary.com/demo/image/upload/v1/hair-business/christmas/new_image.png",
        public_id: "hair-business/christmas/new_image",
    };
    const previous = config({
        zones: { ...config().zones, zone1: [oldImage, ...Array(9).fill(null)] },
    });
    const saved = config({
        zones: { ...config().zones, zone1: [newImage, ...Array(9).fill(null)] },
    });
    const deleted = [];
    Christmas.get = async () => previous;
    Christmas.attachUpload = async () => saved;
    Christmas.listUploads = async () => [{ public_id: oldImage.public_id }, { public_id: newImage.public_id }];
    Christmas.isUsedElsewhere = async () => false;
    cloudinaryService.deleteFromCloudinary = async (publicId) => { deleted.push(publicId); return { result: "ok" }; };
    cloudinaryService.uploadChristmasImage = async () => ({ ...newImage, resource_type: "image" });
    try {
        const res = response();
        await controller.upload({
            body: { zone: "zone1", slot: "0" },
            file: { mimetype: "image/png", size: 20, buffer: Buffer.from("image") },
        }, res);
        assert.equal(res.statusCode, 201);
        assert.deepEqual(deleted, [oldImage.public_id]);
    } finally {
        Christmas.get = oldGet;
        Christmas.attachUpload = oldAttach;
        Christmas.listUploads = oldList;
        Christmas.isUsedElsewhere = oldUsed;
        cloudinaryService.deleteFromCloudinary = oldDelete;
        cloudinaryService.uploadChristmasImage = oldUpload;
    }
});
