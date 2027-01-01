import { changelog } from "../config/changelog.js";
import SectionHeading from "./SectionHeading.jsx";

export default function Changelog() {
  return (
    <section className="section section--tinted" id="changelog">
      <div className="container">
        <SectionHeading
          eyebrow="更新日志"
          title="版本记录"
          description="发布新版本后，在这里记录版本号、发布日期和更新内容。"
        />
        {changelog.length === 0 ? (
          <div className="empty-state">
            更新日志尚未发布，敬请期待。
          </div>
        ) : (
          <div className="changelog-list">
            {changelog.map((entry) => (
              <article className="changelog-item" key={`${entry.version}-${entry.date}`}>
                <div className="changelog-item__meta">
                  <strong>v{entry.version}</strong>
                  <span>{entry.date}</span>
                </div>
                <ul>
                  {entry.changes.map((change) => (
                    <li key={change}>{change}</li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
