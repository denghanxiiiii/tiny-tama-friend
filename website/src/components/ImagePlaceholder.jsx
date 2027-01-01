export default function ImagePlaceholder({ src, alt, label }) {
  if (src) {
    return <img className="media-image" src={src} alt={alt} loading="lazy" />;
  }

  return (
    <div className="media-placeholder" role="img" aria-label={alt || label}>
      <span>{label || "图片占位"}</span>
    </div>
  );
}
