const crypto = require("node:crypto");
const Message = require("../models/messageModel");

const clean = (value) => typeof value === "string" ? value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim() : "";
const validId = (value) => /^\d+$/.test(String(value)) && Number(value) > 0;
const validEmail = (value) => value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
const validBody = (value) => value.length > 0 && value.length <= 5000;
const tokenHash = (token) => crypto.createHash("sha256").update(token).digest("hex");
const sendError = (res) => res.status(500).json({ success: false, message: "The message service could not complete the request. Please try again." });

const messageController = {
    async createConversation(req, res) {
        const name = clean(req.body?.name);
        const email = clean(req.body?.email).toLowerCase();
        const phone = clean(req.body?.phone);
        const body = clean(req.body?.message);
        if (!name || name.length > 150 || !validEmail(email) || phone.length > 40 || !validBody(body)) {
            return res.status(400).json({ success: false, message: "Enter a valid name, email, optional phone number, and message (up to 5,000 characters)." });
        }
        try {
            const token = crypto.randomBytes(32).toString("hex");
            const created = await Message.createConversation({ name, email, phone, tokenHash: tokenHash(token), body });
            return res.status(201).json({ success: true, data: { id: created.conversationId, token } });
        } catch (_error) {
            return sendError(res);
        }
    },

    async getCustomerConversation(req, res) {
        if (!validId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid conversation ID." });
        const token = req.get("x-conversation-token") || "";
        if (!/^[a-f0-9]{64}$/i.test(token)) return res.status(401).json({ success: false, message: "Conversation access could not be verified." });
        try {
            const conversation = await Message.getConversation(req.params.id, tokenHash(token));
            if (!conversation) return res.status(404).json({ success: false, message: "Conversation not found." });
            await Message.markMessagesRead(conversation.id, "admin");
            const messages = await Message.listMessages(conversation.id);
            return res.json({ success: true, data: { conversation, messages } });
        } catch (_error) {
            return sendError(res);
        }
    },

    async addCustomerMessage(req, res) {
        if (!validId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid conversation ID." });
        const token = req.get("x-conversation-token") || "";
        const body = clean(req.body?.message);
        if (!/^[a-f0-9]{64}$/i.test(token)) return res.status(401).json({ success: false, message: "Conversation access could not be verified." });
        if (!validBody(body)) return res.status(400).json({ success: false, message: "Enter a message up to 5,000 characters." });
        try {
            const conversation = await Message.getConversation(req.params.id, tokenHash(token));
            if (!conversation) return res.status(404).json({ success: false, message: "Conversation not found." });
            if (conversation.status !== "open") return res.status(409).json({ success: false, message: "This conversation is closed." });
            await Message.addMessage(conversation.id, "customer", body);
            return res.status(201).json({ success: true, message: "Message sent." });
        } catch (_error) {
            return sendError(res);
        }
    },

    async listAdminConversations(_req, res) {
        try {
            return res.json({ success: true, data: await Message.listForAdmin() });
        } catch (_error) {
            return sendError(res);
        }
    },

    async getAdminConversation(req, res) {
        if (!validId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid conversation ID." });
        try {
            const conversation = await Message.getForAdmin(req.params.id);
            if (!conversation) return res.status(404).json({ success: false, message: "Conversation not found." });
            await Message.markMessagesRead(conversation.id, "customer");
            const messages = await Message.listMessages(conversation.id);
            return res.json({ success: true, data: { conversation, messages } });
        } catch (_error) {
            return sendError(res);
        }
    },

    async addAdminMessage(req, res) {
        if (!validId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid conversation ID." });
        const body = clean(req.body?.message);
        if (!validBody(body)) return res.status(400).json({ success: false, message: "Enter a message up to 5,000 characters." });
        try {
            const conversation = await Message.getForAdmin(req.params.id);
            if (!conversation) return res.status(404).json({ success: false, message: "Conversation not found." });
            if (conversation.status !== "open") return res.status(409).json({ success: false, message: "This conversation is closed." });
            await Message.addMessage(conversation.id, "admin", body);
            return res.status(201).json({ success: true, message: "Reply sent." });
        } catch (_error) {
            return sendError(res);
        }
    },
};

module.exports = messageController;
