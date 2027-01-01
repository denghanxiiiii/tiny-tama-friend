import { installGuides } from "../config/content.js";
import ImagePlaceholder from "./ImagePlaceholder.jsx";
import SectionHeading from "./SectionHeading.jsx";

export default function InstallGuide() {
  return (
    <section className="section" id="install">
      <div className="container">
        <SectionHeading
          eyebrow="安装教程"
          title="几步就能开始陪伴"
          description="以下步骤的图片位置可通过配置替换为实际截图。"
        />
        <div className="install-grid">
          {installGuides.map((guide) => (
            <article className="install-card" key={guide.id}>
              <h3>{guide.title}</h3>
              <div className="install-card__media">
                <ImagePlaceholder
                  src={guide.image}
                  alt={guide.imageAlt}
                  label={`图片占位：${guide.title}`}
                />
              </div>
              <ol>
                {guide.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
