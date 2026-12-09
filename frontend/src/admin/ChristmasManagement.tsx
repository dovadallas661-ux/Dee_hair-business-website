import { useEffect, useState } from "react";
import { Eye, ImagePlus, Snowflake, Trash2, Upload } from "lucide-react";
import api from "../services/api";
import ChristmasAtmosphere from "../storefront/ChristmasAtmosphere";
import "../storefront/storefront-experience.css";

type ChristmasImage = { url: string; public_id?: string | null } | null;
type ChristmasZones = { zone1: ChristmasImage[]; zone2: ChristmasImage[]; zone3: ChristmasImage[] };
type ChristmasConfig = { is_enabled: boolean; announcement: string; zones: ChristmasZones };

const zoneNames = ["zone1", "zone2", "zone3"] as const;
const emptyZones = (): ChristmasZones => ({
  zone1: Array(10).fill(null),
  zone2: Array(10).fill(null),
  zone3: Array(10).fill(null),
});
const emptyConfig = (): ChristmasConfig => ({ is_enabled: false, announcement: "", zones: emptyZones() });
const displayName = (zone: string) => zone.replace("zone", "Zone ");

function imageUrlLoads(url: string) {
  return new Promise<boolean>((resolve) => {
    const image = new Image();
    const timeout = window.setTimeout(() => finish(false), 12000);
    const finish = (loaded: boolean) => {
      window.clearTimeout(timeout);
      image.onload = null;
      image.onerror = null;
      resolve(loaded);
    };
    image.onload = () => finish(true);
    image.onerror = () => finish(false);
    image.src = url;
  });
}

export default function ChristmasManagement() {
  const [config, setConfig] = useState<ChristmasConfig>(emptyConfig);
  const [activeZone, setActiveZone] = useState<typeof zoneNames[number] | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [preview, setPreview] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [failedSlots, setFailedSlots] = useState<string[]>([]);

  async function load() {
    try {
      const response = await api.get("/api/christmas");
      const saved = response.data?.data;
      setConfig({
        is_enabled: Boolean(saved?.is_enabled),
        announcement: saved?.announcement || "",
        zones: Object.fromEntries(zoneNames.map((zone) => [
          zone,
          Array.from({ length: 10 }, (_, index) => saved?.zones?.[zone]?.[index] || null),
        ])) as ChristmasZones,
      });
    } catch (requestError: any) {
      setError(requestError.response?.data?.message || "Christmas settings could not be loaded.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, []);

  function setSlot(zone: typeof zoneNames[number], index: number, image: ChristmasImage) {
    setConfig((current) => ({
      ...current,
      zones: { ...current.zones, [zone]: current.zones[zone].map((item, slot) => slot === index ? image : item) },
    }));
    setFailedSlots((current) => current.filter((slot) => slot !== `${zone}:${index}`));
  }

  async function uploadImage(zone: typeof zoneNames[number], index: number, file?: File) {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 10 * 1024 * 1024) {
      setError("Choose a JPEG, PNG or WebP image under 10 MB.");
      return;
    }
    setUploading(`${zone}:${index}`);
    setUploadProgress(0);
    setError("");
    try {
      const body = new FormData();
      body.append("file", file);
      body.append("zone", zone);
      body.append("slot", String(index));
      const response = await api.post("/api/christmas/upload", body, {
        timeout: 90000,
        onUploadProgress: (event) => {
          if (event.total) setUploadProgress(Math.round((event.loaded / event.total) * 100));
        },
      });
      const image = response.data?.data;
      if (!image?.url || !image?.public_id) throw new Error("The image service returned incomplete image information.");
      setSlot(zone, index, image);
      setMessage(response.data?.message || `Image ${index + 1} uploaded to Cloudinary and saved in ${displayName(zone)}.`);
    } catch (requestError: any) {
      setError(requestError.response?.data?.message || requestError.message || "Image upload failed.");
    } finally {
      setUploading(null);
      setUploadProgress(0);
    }
  }

  async function persist(next: ChristmasConfig, successMessage: string) {
    setSaving(true);
    setError("");
    setMessage("");
    const invalidUrl = zoneNames.some((zone) => next.zones[zone].some((image) => {
      if (!image) return false;
      try { return new URL(image.url).protocol !== "https:"; } catch { return true; }
    }));
    if (invalidUrl) {
      setSaving(false);
      setError("Each image slot must contain a valid HTTPS image URL.");
      return;
    }
    if (failedSlots.length) {
      setSaving(false);
      setError("One or more image URLs failed to load. Replace or remove those images before saving.");
      return;
    }
    const externalImageUrls = zoneNames.flatMap((zone) => next.zones[zone])
      .filter((image): image is NonNullable<ChristmasImage> => Boolean(image?.url && !image.public_id))
      .map((image) => image.url);
    if (externalImageUrls.length) {
      const loaded = await Promise.all(externalImageUrls.map(imageUrlLoads));
      if (loaded.some((result) => !result)) {
        setSaving(false);
        setError("One or more image URLs did not load as images. Replace or remove those images before saving.");
        return;
      }
    }
    try {
      const response = await api.put("/api/christmas", next);
      setConfig(response.data?.data || next);
      setMessage(response.data?.message || successMessage);
    } catch (requestError: any) {
      setError(requestError.response?.data?.message || "Christmas settings could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  async function clearContent() {
    if (!window.confirm("Permanently remove saved Christmas images and configuration? This does not affect images used by products.")) return;
    setSaving(true);
    setError("");
    try {
      const response = await api.delete("/api/christmas");
      setConfig(emptyConfig());
      setActiveZone(null);
      setMessage(response.data?.message || "Christmas content cleared. Product images were not changed.");
    } catch (requestError: any) {
      setError(requestError.response?.data?.message || "Christmas content could not be cleared.");
    } finally {
      setSaving(false);
    }
  }

  const activeImages = activeZone ? config.zones[activeZone] : [];
  const previewConfig = { ...config, is_enabled: true };

  if (loading) return <div className="christmas-admin"><section className="surface"><p className="muted">Loading Christmas settings…</p></section></div>;

  return <div className="christmas-admin">
    <div className="intro"><div><div className="eyebrow"><Snowflake size={16} /> SEASONAL STOREFRONT</div><h1>Christmas Mode</h1><p>Configure three independent image zones. Your regular storefront remains unchanged until you activate the saved design.</p></div></div>
    <section className="surface christmas-control">
      <div><h2>Storefront mode</h2><p className="muted">Switching off restores the original storefront and keeps your saved images.</p></div>
      <label className="christmas-switch"><span>{config.is_enabled ? "On" : "Off"}</span><input type="checkbox" checked={config.is_enabled} disabled={saving || uploading !== null} onChange={(event) => void persist({ ...config, is_enabled: event.target.checked }, "Christmas mode updated.")} /><i /></label>
    </section>
    <section className="surface christmas-announcement">
      <label>Optional announcement <input maxLength={240} value={config.announcement} placeholder="Enter an owner-approved seasonal announcement" onChange={(event) => setConfig((current) => ({ ...current, announcement: event.target.value }))} /></label>
    </section>
    {error && <p className="christmas-feedback is-error" role="alert">{error}</p>}
    {message && <p className="christmas-feedback" role="status">{message}</p>}
    {!activeZone ? <div className="christmas-zone-select" aria-label="Christmas image zones">
      {zoneNames.map((zone) => <button key={zone} className="surface christmas-zone-card" onClick={() => setActiveZone(zone)}>
        <span className="christmas-zone-swatch"><Snowflake /></span><span><strong>{displayName(zone)}</strong><small>{config.zones[zone].filter(Boolean).length} of 10 image slots used</small></span><b>Manage images →</b>
      </button>)}
    </div> : <section className="surface christmas-editor">
      <div className="christmas-editor-head"><div><button className="secondary" onClick={() => setActiveZone(null)}>← All zones</button><h2>{displayName(activeZone)} image management</h2><p className="muted">Images rotate in numbered order, independently of the other zones.</p></div><div className="christmas-zone-tabs">{zoneNames.map((zone) => <button key={zone} className={zone === activeZone ? "is-active" : ""} onClick={() => setActiveZone(zone)}>{displayName(zone)}</button>)}</div></div>
      <div className="christmas-slots">{activeImages.map((image, index) => <article className="christmas-slot" key={`${activeZone}-${index}`}>
        <div className="christmas-slot-preview">{image?.url && !failedSlots.includes(`${activeZone}:${index}`) ? <img src={image.url} alt={`${displayName(activeZone)} image ${index + 1}`} onError={() => setFailedSlots((current) => [...new Set([...current, `${activeZone}:${index}`])])} /> : <div><ImagePlus /><span>{failedSlots.includes(`${activeZone}:${index}`) ? "Image URL could not be loaded" : "No image selected"}</span></div>}<strong>Image {index + 1}</strong></div>
        <label className="christmas-url">Image URL<input type="url" value={image?.url || ""} placeholder="https://…" onChange={(event) => setSlot(activeZone, index, event.target.value ? { url: event.target.value } : null)} /></label>
        <div className="christmas-slot-actions"><label className="secondary christmas-upload"><Upload size={15} />{uploading === `${activeZone}:${index}` ? `Uploading ${uploadProgress}%` : image?.url ? "Replace image" : "Upload image"}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={uploading !== null} onChange={(event) => { void uploadImage(activeZone, index, event.target.files?.[0]); event.currentTarget.value = ""; }} /></label><button className="secondary" disabled={!image || saving || uploading !== null} onClick={() => setSlot(activeZone, index, null)}><Trash2 size={15} /> Remove</button>{uploading === `${activeZone}:${index}` && <progress className="christmas-upload-progress" aria-label={`Image ${index + 1} upload progress`} value={uploadProgress} max="100" />}</div>
      </article>)}</div>
    </section>}
    <section className="surface christmas-actions">
      <button className="secondary" onClick={() => setPreview(true)}><Eye size={16} /> Preview Christmas Mode</button>
      <button className="secondary" disabled={saving || uploading !== null} onClick={() => void persist(config, "Christmas changes saved.")}>{saving ? "Saving…" : "Save Changes"}</button>
      <button className="primary" disabled={saving || loading || uploading !== null} onClick={() => void persist({ ...config, is_enabled: true }, "Christmas mode activated on the storefront.")}>{saving ? "Saving…" : "Activate on Storefront"}</button>
      <button className="secondary" disabled={saving || uploading !== null || !config.is_enabled} onClick={() => void persist({ ...config, is_enabled: false }, "Christmas mode disabled. Saved images were preserved.")}>Disable Christmas Mode</button>
      <button className="danger christmas-clear" disabled={saving || uploading !== null} onClick={() => void clearContent()}><Trash2 size={16} /> Clear Christmas Content</button>
    </section>
    {preview && <div className="christmas-preview-scrim" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setPreview(false); }}>
      <section className="christmas-preview-modal surface" role="dialog" aria-modal="true" aria-labelledby="christmas-preview-title">
        <header><div><span className="eyebrow"><Snowflake size={14} /> PREVIEW ONLY</span><h2 id="christmas-preview-title">Christmas storefront preview</h2></div><button className="secondary" onClick={() => setPreview(false)}>Close</button></header>
        <p className="muted">This preview is visible only in this admin dialog. Activating is a separate action.</p>
        <div className="christmas-preview-stage"><ChristmasAtmosphere configuration={previewConfig} preview /><div className="christmas-preview-copy"><span>DEE HAIRLAB</span><h3>Seasonal atmosphere preview</h3><p>Your existing storefront content remains in place.</p></div></div>
        <div className="christmas-preview-zones">{zoneNames.map((zone) => <span key={zone}>{displayName(zone)} · {config.zones[zone].filter(Boolean).length} images</span>)}</div>
      </section>
    </div>}
  </div>;
}
