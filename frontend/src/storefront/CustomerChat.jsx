import { useCallback, useEffect, useState } from "react";
import { publicApi } from "../services/api";

const STORAGE_KEY = "dee-hair-customer-conversation";
const emptySession = () => ({ id: "", token: "" });
const requestMessage = (error) => error?.response?.data?.message || "Your message could not be sent. Please try again.";
const dateTime = (value) => new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));

export default function CustomerChat({ initialMessage = "" }) {
  const [session, setSession] = useState(() => {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || emptySession(); }
    catch { return emptySession(); }
  });
  const [messages, setMessages] = useState([]);
  const [conversation, setConversation] = useState(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [draft, setDraft] = useState(initialMessage);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const loadConversation = useCallback(async () => {
    if (!session.id || !session.token) return;
    try {
      const response = await publicApi.get(`/api/messages/conversations/${session.id}`, { headers: { "X-Conversation-Token": session.token } });
      setConversation(response.data.data.conversation);
      setMessages(response.data.data.messages || []);
      setError("");
    } catch (requestError) {
      setError(requestMessage(requestError));
    }
  }, [session]);

  useEffect(() => {
    if (!session.id) return undefined;
    let active = true;
    setLoading(true);
    loadConversation().finally(() => { if (active) setLoading(false); });
    const timer = window.setInterval(() => { if (active) void loadConversation(); }, 5000);
    return () => { active = false; window.clearInterval(timer); };
  }, [session.id, loadConversation]);

  async function submit(event) {
    event.preventDefault();
    const message = draft.trim();
    if (!message || sending) return;
    setSending(true); setError("");
    try {
      if (!session.id) {
        const response = await publicApi.post("/api/messages/conversations", { name, email, phone, message });
        const next = { id: String(response.data.data.id), token: response.data.data.token };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        setSession(next); setDraft("");
        await publicApi.post(`/api/messages/conversations/${next.id}/ai`, { message }, { headers: { "X-Conversation-Token": next.token } });
      } else {
        await publicApi.post(`/api/messages/conversations/${session.id}/ai`, { message }, { headers: { "X-Conversation-Token": session.token } });
        setDraft(""); await loadConversation();
      }
    } catch (requestError) {
      setError(requestMessage(requestError));
    } finally { setSending(false); }
  }

  function startOver() {
    localStorage.removeItem(STORAGE_KEY);
    setSession(emptySession()); setConversation(null); setMessages([]); setName(""); setEmail(""); setPhone(""); setDraft(""); setError("");
  }

  return <div className="customer-chat" aria-live="polite">
    {!session.id ? <form className="contact-form" onSubmit={submit}>
      <span className="store-eyebrow">SEND US A MESSAGE</span><h2>How can we help?</h2>
      <label>Full Name<input autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} maxLength={150} required /></label>
      <label>Email Address<input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} maxLength={254} required /></label>
      <label>Phone Number<input type="tel" autoComplete="tel" value={phone} onChange={(event) => setPhone(event.target.value)} maxLength={40} /></label>
      <label>Message<textarea rows="5" value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={5000} required /></label>
      {error && <p className="chat-error" role="alert">{error}</p>}
      <button type="submit" className="submit-message" disabled={sending}>{sending ? "Sending…" : "Send Message"}</button>
      <p className="chat-note">Your conversation stays available in this browser. No customer account is needed.</p>
    </form> : <section className="chat-thread" aria-label="Your Dee HairLab conversation">
      <div className="chat-thread-heading"><div><span className="store-eyebrow">YOUR CONVERSATION</span><h2>{conversation?.customer_name ? `Hello, ${conversation.customer_name}` : "Dee HairLab"}</h2></div><button type="button" className="chat-new" onClick={startOver}>Start a new conversation</button></div>
      <div className="chat-messages" aria-live="polite">
        {loading && !messages.length && <p className="chat-note">Loading conversation…</p>}
        {!loading && !messages.length && !error && <p className="chat-note">No messages are available yet.</p>}
        {messages.map((item) => <article className={`chat-message ${item.sender === "customer" ? "from-customer" : "from-admin"}`} key={item.id}>
          <p>{item.body}</p><small>{dateTime(item.created_at)}{item.sender === "customer" ? item.read_at ? " · Read by Dee HairLab" : " · Sent" : " · Dee HairLab"}</small>
        </article>)}
      </div>
      {error && <p className="chat-error" role="alert">{error}</p>}
      {conversation?.status === "open" ? <form className="chat-reply-form" onSubmit={submit}><label className="visually-hidden" htmlFor="customer-reply">Reply</label><textarea id="customer-reply" rows="3" maxLength={5000} value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Write your message…" required /><button type="submit" className="submit-message" disabled={sending}>{sending ? "Sending…" : "Send"}</button></form> : <p className="chat-note">This conversation is closed.</p>}
      <p className="chat-note">Replies refresh automatically. Keep this browser storage to return to this conversation.</p>
    </section>}
  </div>;
}
