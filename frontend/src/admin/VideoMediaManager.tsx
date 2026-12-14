import { useMemo, useState } from "react";
import api from "../services/api";

type Media = {
  id: number;
  media_type: "image" | "video";
  media_url: string;
  alt_text: string | null;
  sort_order: number;
};
type Product = { id: number; name: string; media: Media[] };

function requestError(error: any) {
  return error?.response?.data?.message || error?.message || "The media request could not be completed.";
}

export default function VideoMediaManager({ products, onRefresh }: { products: Product[]; onRefresh: () => Promise<void> }) {
  const [productId, setProductId] = useState(products[0]?.id || 0);
  const [editing, setEditing] = useState<Media | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const activeProductId = products.some((item) => item.id === productId) ? productId : products[0]?.id || 0;
  const product = products.find((item) => item.id === activeProductId);
  const media = useMemo(
    () => [...(product?.media || [])].sort((a, b) => a.sort_order - b.sort_order || a.id - b.id),
    [product],
  );
  const videoCount = media.filter((item) => item.media_type === "video").length;

  async function uploadVideo(file: File | undefined) {
    if (!file || !product) return;
    if (!["video/mp4", "video/webm"].includes(file.type)) {
      setError("Choose an MP4 or WebM video.");
      return;
    }
    setError("");
    setNotice("");
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const result = await api.post("/api/uploads", form);
      const asset = result.data?.data;
      if (typeof asset?.url !== "string" || typeof asset?.public_id !== "string") {
        throw new Error("The media service returned an incomplete video record.");
      }
      await api.post(`/api/product-images/${product.id}`, {
        media_type: "video",
        media_url: asset.url,
        cloudinary_public_id: asset.public_id,
        alt_text: file.name,
        sort_order: media.length ? Math.max(...media.map((item) => item.sort_order)) + 1 : 0,
      });
      setNotice("Video uploaded and added to the selected product gallery.");
      await onRefresh();
    } catch (uploadError) {
      setError(requestError(uploadError));
    } finally {
      setUploading(false);
    }
  }

  async function saveVideo() {
    if (!editing) return;
    setError("");
    try {
      await api.put(`/api/product-images/${editing.id}`, { alt_text: editing.alt_text || "" });
      setNotice("Video title saved.");
      setEditing(null);
      await onRefresh();
    } catch (saveError) {
      setError(requestError(saveError));
    }
  }

  async function moveVideo(mediaId: number, direction: -1 | 1) {
    if (!product) return;
    const position = media.findIndex((item) => item.id === mediaId);
    const target = position + direction;
    if (position < 0 || target < 0 || target >= media.length) return;
    const ordered = [...media];
    [ordered[position], ordered[target]] = [ordered[target], ordered[position]];
    setError("");
    try {
      await api.patch(`/api/product-images/${product.id}/order`, {
        media_ids: ordered.map((item) => item.id),
      });
      setNotice("Product gallery order saved.");
      await onRefresh();
    } catch (orderError) {
      setError(requestError(orderError));
    }
  }

  async function deleteVideo(item: Media) {
    if (!window.confirm(`Delete this ${item.media_type} from ${product?.name || "the product"}?`)) return;
    setError("");
    try {
      await api.delete(`/api/product-images/${item.id}`);
      setNotice("Product media removed.");
      await onRefresh();
    } catch (deleteError) {
      setError(requestError(deleteError));
    }
  }

  return <section className="surface video-media-manager">
    <div className="intro">
      <div><div className="eyebrow">CATALOG MEDIA</div><h1>Video library</h1><p>Manage videos stored in Cloudinary and attached to live product galleries.</p></div>
      <label className="primary video-upload-control">{uploading ? "Uploading…" : "Upload video"}
        <input type="file" accept="video/mp4,video/webm" disabled={uploading || !product} onChange={(event) => {
          void uploadVideo(event.currentTarget.files?.[0]);
          event.currentTarget.value = "";
        }} />
      </label>
    </div>
    <div className="form-stack">
      <label>Product gallery<select value={activeProductId || ""} onChange={(event) => { setProductId(Number(event.target.value)); setEditing(null); }}>
        {!products.length && <option value="">No products available</option>}
        {products.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select></label>
      <p className="muted">{videoCount} {videoCount === 1 ? "video" : "videos"} · Gallery order includes photos as well as videos.</p>
      {error && <p role="alert" className="video-media-error">{error}</p>}
      {notice && <p role="status" className="video-media-notice">{notice}</p>}
      {media.length ? <div className="video-media-list">{media.map((item, index) => <article className="video-media-row" key={item.id}>
        <div className="video-media-preview">{item.media_type === "video"
          ? <video src={`${item.media_url}#t=0.1`} muted preload="metadata" playsInline />
          : <img src={item.media_url} alt={item.alt_text || ""} loading="lazy" />}</div>
        <div className="video-media-info"><strong>{item.alt_text || (item.media_type === "video" ? "Untitled video" : "Product image")}</strong><span>{item.media_type === "video" ? "Video" : "Image"} · Position {index + 1}</span></div>
        <div className="video-media-actions">
          {item.media_type === "video" && <button className="secondary" onClick={() => setEditing(editing?.id === item.id ? null : { ...item })}>Edit title</button>}
          <button className="secondary" disabled={!index} aria-label={`Move ${item.alt_text || item.media_type} earlier`} onClick={() => void moveVideo(item.id, -1)}>Move up</button>
          <button className="secondary" disabled={index === media.length - 1} aria-label={`Move ${item.alt_text || item.media_type} later`} onClick={() => void moveVideo(item.id, 1)}>Move down</button>
          <button className="danger" onClick={() => void deleteVideo(item)}>Delete</button>
        </div>
        {editing?.id === item.id && <form className="video-media-edit" onSubmit={(event) => { event.preventDefault(); void saveVideo(); }}>
          <label>Video title and accessibility text<input maxLength={255} value={editing.alt_text || ""} onChange={(event) => setEditing({ ...editing, alt_text: event.target.value })} /></label>
          <button className="primary" type="submit">Save title</button>
          <button className="secondary" type="button" onClick={() => setEditing(null)}>Cancel</button>
        </form>}
      </article>)}</div> : <p className="empty">{product ? "No media is attached to this product yet." : "Create a product before managing videos."}</p>}
    </div>
  </section>;
}
