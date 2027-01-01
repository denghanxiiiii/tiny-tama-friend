import { features } from "../config/content.js";
import ImagePlaceholder from "./ImagePlaceholder.jsx";
import SectionHeading from "./SectionHeading.jsx";

export default function Features() {
  return (
    <section className="section" id="features">
      <div className="container">
        <SectionHeading
          eyebrow="关于 TinyTama Friend"
          title="一只属于你的桌面小伙伴"
          description="轻巧、可爱、不打扰，让桌宠成为日常桌面的一部分。"
        />
        <div className="feature-grid">
          {features.map((feature) => (
            <article className="feature-card" key={feature.id}>
              <div className="feature-card__media">
                <ImagePlaceholder
                  src={feature.image}
                  alt={feature.imageAlt}
                  label={`图片占位：${feature.title}`}
                />
              </div>
              <h3>{feature.title}</h3>
              <p>{feature.description}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
