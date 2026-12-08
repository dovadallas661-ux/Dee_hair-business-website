import { useLayoutEffect, useRef, useState } from 'react'

export const topics = [
 ['Getting Started','Start with a category, create a product, then add and associate its images. Catalog edits save through the existing authenticated API.'],
 ['Understanding Products','Add Product opens the creation form. Use a clear name, URL-friendly slug, description, category and price. Select a product to edit it. Saving creates or updates the product through the JWT-protected API.'],
 ['Understanding Categories','Categories group products into collections. Create and Edit save through the existing category API. Active categories can appear in the storefront preview.'],
 ['Managing Product Images','Choose a product before uploading. Files are sent to Cloudinary, then recorded through the product media API. The API requires media to belong to a product.'],
 ['Understanding Product Variations','Variations are choices within one product, such as lengths. Select a parent product to view and manage variations with the existing create, update, availability and delete endpoints.'],
 ['Understanding Product Status','Featured and sold out status are saved on the product record. Archiving is supported, but the products list endpoint excludes archived products, so archived counts and restore actions are unavailable here.'],
 ['Navigating the Dashboard','Use Dashboard in the sidebar to return to the overview. Catalog tools and customer Contact and Chatting tools are available in the workspace. AI remains a planned module. Open Storefront opens the customer website root in a new tab.'],
 ['Common Questions','Does this save live changes? Product, category, image and variation changes use the configured API. Can I take the tour again? Yes, choose Take a Tour here anytime.'],
] as const

export const steps = [
 ['Dashboard overview','Overview','.intro','Return here anytime using Dashboard. The overview summarizes this session’s catalog and links to common tasks.'],
 ['Sidebar navigation','Overview','.sidebar nav','Dashboard summarizes the catalog. Products, Categories, Product Media and Variations organize it. Contact and Chatting provide customer support tools. AI remains planned. Help Centre and Settings cover guidance and your session.'],
 ['Product management','Products','.intro .primary',topics[1][1]],
 ['Categories','Categories','.intro .primary',topics[2][1]],
 ['Product media','Image Library','.form-stack h2',topics[3][1]],
 ['Variations','Product Variations','.intro',topics[4][1]],
 ['Product status','Overview','.inventory .section-head',topics[5][1]],
 ['Open Storefront','Overview','.admin-store-link a','Opens the customer website root in a new tab. The previous storefront design has been removed while the replacement is prepared.'],
 ['Customer Chatting','Chatting','.intro','Open a customer conversation to read its messages and reply. New messages and replies are saved through the messaging API; customer replies appear when their conversation refreshes.'],
 ['AI Assistant','AI Assistant','.intro','This planned assistant could help with dashboard questions, product copy and customer replies. Insights need verified data. No AI responses or record access are available.'],
 ['Profile and settings','Settings','.intro','Open Settings here or from the administrator menu. Profile and security changes are unavailable; session controls work locally.'],
 ['Logout','Settings','.session-action','Sign out removes the JWT from this browser and returns to administrator sign in.'],
] as const

export const onboardingKey = 'dee-hairlab-onboarding-v1'
export function seenGuide(){try{return localStorage.getItem(onboardingKey)==='done'}catch{return false}}

export function Guide({step,move,close}:{step:number;move:(n:number)=>void;close:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null)
 const heading=useRef<HTMLHeadingElement>(null)
 const [rect,setRect]=useState<DOMRect|null>(null)
 const current=steps[step]
 useLayoutEffect(()=>{const node=dialog.current!;node.showModal();return()=>node.close()},[])
 useLayoutEffect(()=>{
  heading.current?.focus()
  const target=current&&document.querySelector(current[2])
  target?.scrollIntoView({block:'start',behavior:'instant'})
  const update=()=>setRect(target?target.getBoundingClientRect():null)
  update()
  window.addEventListener('resize',update)
  window.addEventListener('scroll',update,true)
  return()=>{window.removeEventListener('resize',update);window.removeEventListener('scroll',update,true)}
 },[current])
 return <dialog ref={dialog} className={`guide ${rect?'guided':''}`} aria-labelledby="guide-title" onCancel={e=>{e.preventDefault();close()}}>
  {rect&&<div className="guide-spot" aria-hidden="true" style={{top:Math.max(4,rect.top-4),left:Math.max(4,rect.left-4),width:Math.min(innerWidth-8,rect.width+8),height:Math.min(rect.height+8,innerHeight*.55)}}/>}
  <section className="surface form-stack guide-card">
   <p className="eyebrow">{current?`GUIDED TOUR · ${step+1} OF ${steps.length}`:'DEE HAIRLAB · GETTING STARTED'}</p>
   <h2 id="guide-title" tabIndex={-1} ref={heading}>{current?.[0]||(step<0?'Welcome to DEE HAIRLAB':'You’ve finished the tour')}</h2>
   {current&&<progress className="w-full accent-[#C5A15B]" aria-label="Tour progress" value={step+1} max={steps.length}/>}
   <p className="muted">{current?.[3]||(step<0?"Your business management workspace is ready. Let’s take a quick tour of products, categories, images and what’s coming next.":'You can replay the tour anytime from Help Centre.')}</p>
   <div className="flex flex-wrap gap-2">
    {step<0?<><button className="primary" onClick={()=>move(0)}>Start Guided Tour</button><button className="secondary" onClick={close}>Skip for Now</button></>:current?<><button className="secondary" disabled={!step} onClick={()=>move(step-1)}>Previous</button><button className="primary" onClick={()=>move(step+1)}>{step===steps.length-1?'Finish Tour':'Next'}</button><button className="text-btn" onClick={close}>Skip Tour</button></>:<button className="primary" onClick={close}>Go to Dashboard</button>}
   </div>
  </section>
 </dialog>
}

export function HelpCentre({replay}:{replay:()=>void}){
 return <><div className="intro"><div><div className="eyebrow">WORKSPACE GUIDE</div><h1>Help Centre</h1><p>Step-by-step guidance for managing your catalog.</p></div><button className="primary" onClick={replay}>Take a Tour</button></div>
 <section className="surface form-stack">{topics.map(([title,body])=><details key={title} className="border-b border-[#e9e0d5] pb-2"><summary className="cursor-pointer py-3 font-bold">{title}</summary><p className="muted pb-3">{body}</p></details>)}</section>
 <details className="surface px-5"><summary className="cursor-pointer py-3 font-bold">Backend integration checklist</summary><p className="muted pb-3">Known route groups: /api/auth, /api/categories, /api/products, /api/uploads, /api/product-images and /api/product-variations. Verify methods, payload fields, JWT lifecycle, upload requirements, associations and supported status changes before connecting these screens.</p></details></>
}

const prompts=['How do I add a product?','Help me draft a product description','Draft a reply about availability','Summarize catalog trends']
export function FutureModule({ai}:{ai:boolean}){
 const [prompt,setPrompt]=useState(''),[query,setQuery]=useState(''),[filter,setFilter]=useState('All conversations'),[preview,setPreview]=useState('Empty')
 return <>
  <div className="intro"><div><div className="eyebrow">PLANNED WORKSPACE</div><h1>{ai?'DEE HAIRLAB AI Assistant':'Customer Messaging Centre'}</h1><p>{ai?'Coming Soon — AI Integration Required':'Coming Soon — Backend Integration Required'}</p></div>{ai&&<button className="secondary" onClick={()=>{setPrompt('');setPreview('Empty')}}>New conversation</button>}</div>
  <div className="module-grid">
   <section className="surface form-stack">
    <h2>{ai?'Assistant tools':'Inbox overview'}</h2>
    {ai?<><dl className="grid gap-3">{['Business Assistant|Dashboard and catalog guidance','Product Description Assistant|Titles and product copy','Customer Response Assistant|Drafts for customer enquiries','Business Insights Assistant|Summaries and trends when verified data is available'].map(item=>{const [title,body]=item.split('|');return <div key={title}><dt className="font-bold">{title}</dt><dd className="muted">{body}</dd></div>})}</dl><label>Interface state preview<select value={preview} onChange={e=>setPreview(e.target.value)}>{['Empty','Loading','Error'].map(s=><option key={s}>{s}</option>)}</select></label></>:<>
    <dl className="grid grid-cols-2 gap-2"><div><dt>Total conversations</dt><dd>—</dd></div><div><dt>Unread messages</dt><dd>—</dd></div></dl>
    <label>Search conversations<input type="search" value={query} onChange={e=>setQuery(e.target.value)}/></label>
    <label>Conversation filter<select value={filter} onChange={e=>setFilter(e.target.value)}>{['All conversations','Unread','Archived'].map(s=><option key={s}>{s}</option>)}</select></label>
    <h2>Recent conversations</h2><p className="muted" role="status">{query||filter!=='All conversations'?'No conversations to filter.':'No conversations available.'} The inbox is not connected.</p>
    </>}
   </section>
   <section className="surface form-stack">
    <h2>{ai?'Conversation':'Message history'}</h2>
    <div className="rounded-md bg-[#F7F5F0] p-5" role="status">{ai?(preview==='Loading'?'Loading preview · A pending request would be shown here. No request was sent.':preview==='Error'?'Error preview · A failed request would appear here. No request was attempted.':'No messages yet. Explore a suggested prompt below. Prompts are not sent; the assistant cannot access business records.'):'Select a conversation when messaging is connected to see messages, timestamps and unread indicators.'}</div>
    {ai?<div className="flex flex-wrap gap-2">{prompts.map(p=><button className="secondary !whitespace-normal" key={p} onClick={()=>setPrompt(p)}>{p}</button>)}</div>:null}
    <label>{ai?'Local prompt draft':'Reply'}<textarea disabled={!ai} value={ai?prompt:''} onChange={e=>setPrompt(e.target.value)}/></label>
    <div className="flex flex-wrap gap-2"><button className="primary" disabled>Send</button>{!ai&&<><button className="secondary" disabled>Mark as read</button><button className="secondary" disabled>Archive</button></>}</div>
    <p className="muted">{ai?'Sending requires an AI integration.':'Reply and inbox actions require messaging storage and delivery.'}</p>
   </section>
   {!ai&&<aside className="surface form-stack"><h2>Customer context</h2><div className="avatar" aria-hidden="true">—</div><p>No customer selected</p><p className="muted">Profile and conversation status will appear here when connected.</p></aside>}
  </div>
 </>
}
