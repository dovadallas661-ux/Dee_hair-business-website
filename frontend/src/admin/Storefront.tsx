import { useEffect } from 'react'
import type { Clip, Submission } from './VideoStudio'

type Category = { id: number; sort_order: number; is_active: boolean }
type Product = { id: number; category_id: number; is_archived: boolean }
type Media = { products: number[] }
type Catalog = {
 categories: Category[]
 products: Product[]
 images: Media[]
 clips: Clip[]
 gallery: Submission[]
}

const channelName = 'deehairlab-local-store-v1'

export function useStorefrontPublisher(
 products: Product[],
 categories: Category[],
 images: Media[],
 clips: Clip[],
 gallery: Submission[],
) {
 useEffect(() => {
  if (typeof BroadcastChannel === 'undefined') return
  const channel = new BroadcastChannel(channelName)
  const visibleCategories = categories.filter(category => category.is_active).sort((a, b) => a.sort_order - b.sort_order)
  const visibleProducts = products.filter(product => !product.is_archived && visibleCategories.some(category => category.id === product.category_id))
  const ids = new Set(visibleProducts.map(product => product.id))
  const snapshot: Catalog = {
   categories: visibleCategories,
   products: visibleProducts,
   images: images.filter(image => image.products.some(id => ids.has(id))),
   clips: clips.filter(clip => clip.product !== null && ids.has(clip.product)),
   gallery: gallery.filter(submission => submission.state === 'Published'),
  }
  const send = () => channel.postMessage({ catalog: snapshot })
  channel.onmessage = event => { if (event.data === 'catalog-request') send() }
  send()
  return () => channel.close()
 }, [products, categories, images, clips, gallery])
}
