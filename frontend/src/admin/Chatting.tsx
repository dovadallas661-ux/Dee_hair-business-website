import { useCallback, useEffect, useState } from 'react'
import api from '../services/api'
import './chatting.css'

type Conversation = { id: number; customer_name: string; customer_email: string; customer_phone: string | null; status: string; ai_mode?: string; created_at: string; last_message_at: string; latest_message: string; unread_count: number }
type Message = { id: number; sender: 'customer' | 'admin'; body: string; read_at: string | null; created_at: string }
type Thread = { conversation: Conversation; messages: Message[] }
const showTime = (value?: string) => value ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : ''
const errorText = (error: any) => error?.response?.data?.message || 'The conversation service could not be reached.'

export default function Chatting() {
  const [items, setItems] = useState<Conversation[]>([])
  const [activeId, setActiveId] = useState<number | null>(null)
  const [thread, setThread] = useState<Thread | null>(null)
  const [draft, setDraft] = useState('')
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')

  const loadList = useCallback(async () => {
    try {
      const response = await api.get('/api/messages/admin/conversations')
      setItems(Array.isArray(response.data?.data) ? response.data.data : [])
      setError('')
    } catch (requestError) { setError(errorText(requestError)) }
    finally { setLoading(false) }
  }, [])

  const loadThread = useCallback(async (id: number) => {
    try {
      const response = await api.get(`/api/messages/admin/conversations/${id}`)
      setThread(response.data?.data || null)
      setError('')
      void loadList()
    } catch (requestError) { setError(errorText(requestError)) }
  }, [loadList])

  useEffect(() => {
    void loadList()
    const timer = window.setInterval(() => void loadList(), 10000)
    return () => window.clearInterval(timer)
  }, [loadList])

  useEffect(() => {
    if (!activeId) { setThread(null); return undefined }
    void loadThread(activeId)
    const timer = window.setInterval(() => void loadThread(activeId), 5000)
    return () => window.clearInterval(timer)
  }, [activeId, loadThread])

  async function reply(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!activeId || !draft.trim() || sending) return
    setSending(true); setError('')
    try {
      await api.post(`/api/messages/admin/conversations/${activeId}/messages`, { message: draft.trim() })
      setDraft('')
      await loadThread(activeId)
      await loadList()
    } catch (requestError) { setError(errorText(requestError)) }
    finally { setSending(false) }
  }

  return <div className="intro-chatting">
    <div className="intro"><div><div className="eyebrow">CUSTOMER CARE</div><h1>Chatting</h1><p>Read and reply to messages sent through the customer storefront.</p></div><button className="secondary" onClick={() => void loadList()}>Refresh inbox</button></div>
    {error && <p className="chat-admin-error" role="alert">{error}</p>}
    <section className="surface admin-chat-layout" aria-label="Customer conversations">
      <aside className="admin-conversation-list" aria-label="Conversation list">
        {loading && <p className="muted">Loading conversations…</p>}
        {!loading && !items.length && !error && <p className="empty">No customer conversations yet.</p>}
        {items.map((item) => <button type="button" key={item.id} className={`admin-conversation ${activeId === item.id ? 'active' : ''}`} onClick={() => setActiveId(item.id)}>
          <span className="admin-conversation-top"><strong>{item.customer_name}</strong>{Number(item.unread_count) > 0 && <em>{item.unread_count}</em>}</span>
          <span className="admin-conversation-email">{item.customer_email}</span>
          <span className="admin-conversation-preview">{item.latest_message || 'No messages'}</span>
          <small>{showTime(item.last_message_at)}</small>
        </button>)}
      </aside>
      <section className="admin-chat-thread" aria-label="Selected conversation">
        {!activeId && <div className="admin-chat-placeholder"><strong>Choose a conversation</strong><span>New customer messages will appear in the list.</span></div>}
        {activeId && !thread && <p className="muted">Loading conversation…</p>}
        {thread && <>
          <header className="admin-chat-person"><div><h2>{thread.conversation.customer_name}</h2><p>{thread.conversation.customer_email}{thread.conversation.customer_phone ? ` · ${thread.conversation.customer_phone}` : ''}</p></div><div className="admin-chat-mode"><span>{thread.conversation.status}</span>{thread.conversation.ai_mode === 'human' ? <button className="secondary" onClick={async()=>{await api.patch(`/api/messages/admin/conversations/${activeId}/mode`,{mode:'ai'});await loadThread(activeId)}}>Return to AI</button> : <button className="secondary" onClick={async()=>{await api.patch(`/api/messages/admin/conversations/${activeId}/mode`,{mode:'human'});await loadThread(activeId)}}>Take over</button>}</div></header>
          <div className="admin-chat-messages" aria-live="polite">
            {thread.messages.map((message) => <article key={message.id} className={`admin-chat-message ${message.sender === 'admin' ? 'from-admin' : 'from-customer'}`}>
              <p>{message.body}</p><small>{message.sender === 'admin' ? 'You' : thread.conversation.customer_name} · {showTime(message.created_at)}{message.sender === 'admin' ? ` · ${message.read_at ? 'Read by customer' : 'Sent'}` : ''}</small>
            </article>)}
          </div>
          {thread.conversation.status === 'open' ? <form className="admin-chat-reply" onSubmit={reply}><label className="visually-hidden" htmlFor="admin-chat-reply">Write a reply</label><textarea id="admin-chat-reply" rows={3} maxLength={5000} value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Write a reply…" required /><button className="primary" disabled={sending}>{sending ? 'Sending…' : 'Send reply'}</button></form> : <p className="muted">This conversation is closed.</p>}
        </>}
      </section>
    </section>
  </div>
}
