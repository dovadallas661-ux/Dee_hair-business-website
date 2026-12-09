import { useEffect, useState } from "react";

const zoneNames = ["zone1", "zone2", "zone3"];

function RotatingZone({ name, images }) {
  const [index, setIndex] = useState(0);
  const [failed, setFailed] = useState([]);
  useEffect(() => {
    if (images.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    const timer = window.setInterval(() => setIndex((current) => (current + 1) % images.length), 3000);
    return () => window.clearInterval(timer);
  }, [images.length]);
  if (!images.length) return null;
  return <div className={`christmas-zone ${name}`} aria-hidden="true">
    {images.map((image, imageIndex) => failed.includes(imageIndex) ? null : <img
      key={`${image.url}-${imageIndex}`}
      src={image.url}
      alt=""
      loading={imageIndex < 2 ? "eager" : "lazy"}
      className={imageIndex === index ? "is-current" : ""}
      onError={() => setFailed((current) => [...new Set([...current, imageIndex])])}
    />)}
  </div>;
}

export default function ChristmasAtmosphere({ configuration, preview = false }) {
  if (!configuration?.is_enabled) return null;
  const zones = configuration.zones || {};
  return <div className={`christmas-atmosphere${preview ? " is-preview" : ""}`} aria-hidden="true">
    {zoneNames.map((name) => {
      const images = Array.isArray(zones[name]) ? zones[name].filter((image) => image?.url) : [];
      return <RotatingZone key={name} name={name} images={images} />;
    })}
  </div>;
}
