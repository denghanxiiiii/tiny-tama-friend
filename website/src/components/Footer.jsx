import { site } from "../config/site.js";

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="container footer-layout">
        <div>
          <p className="footer-brand">{site.name}</p>
          <p className="footer-intro">{site.intro}</p>
        </div>
        <div className="footer-links">
          {site.githubUrl ? (
            <a href={site.githubUrl} target="_blank" rel="noreferrer">
              GitHub 项目地址
            </a>
          ) : (
            <span className="footer-placeholder">GitHub 项目地址（待配置）</span>
          )}
          {site.feedbackUrl ? (
            <a href={site.feedbackUrl} target="_blank" rel="noreferrer">
              用户反馈
            </a>
          ) : (
            <span className="footer-placeholder">用户反馈（待配置）</span>
          )}
        </div>
      </div>
      <div className="container footer-bottom">
        <span>© {new Date().getFullYear()} {site.name}</span>
      </div>
    </footer>
  );
}
