import { site } from "../config/site.js";

export default function Hero() {
  return (
    <section className="hero" id="top">
      <img
        className="hero__image"
        src={site.heroImage}
        alt=""
        aria-hidden="true"
      />
      <div className="hero__overlay" aria-hidden="true" />

      <nav className="site-nav" aria-label="主导航">
        <a className="site-nav__brand" href="#top">
          {site.name}
        </a>
        <div className="site-nav__links">
          <a href="#features">功能</a>
          <a href="#download">下载</a>
          <a href="#install">安装教程</a>
          <a href="#changelog">更新日志</a>
        </div>
      </nav>

      <div className="hero__content">
        <p className="hero__eyebrow">桌面宠物 · 陪伴每一天</p>
        <h1>{site.name}</h1>
        <p className="hero__tagline">{site.tagline}</p>
        <p className="hero__intro">{site.intro}</p>
        <div className="hero__actions">
          <a className="button button--primary" href="#download">
            Download 下载
          </a>
          <a className="button button--ghost" href="#features">
            了解功能
          </a>
        </div>
      </div>
    </section>
  );
}
