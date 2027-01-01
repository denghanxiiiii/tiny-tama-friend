import { downloads } from "../config/downloads.js";
import SectionHeading from "./SectionHeading.jsx";

export default function Downloads() {
  return (
    <section className="section section--tinted" id="download">
      <div className="container">
        <SectionHeading
          eyebrow="下载中心"
          title="选择你的平台"
          description="安装包托管在 GitHub Releases。当前下载地址为占位配置，发布后填入即可。"
        />
        <div className="download-grid">
          {downloads.map((item) => (
            <article className="download-card" key={item.id}>
              <div className="download-card__badge">{item.platform}</div>
              <h3>{item.target}</h3>
              <p>{item.description}</p>
              {item.url ? (
                <a
                  className="button button--primary button--small"
                  href={item.url}
                  target="_blank"
                  rel="noreferrer"
                >
                  前往下载
                </a>
              ) : (
                <button
                  className="button button--disabled button--small"
                  type="button"
                  disabled
                >
                  下载地址待配置
                </button>
              )}
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
