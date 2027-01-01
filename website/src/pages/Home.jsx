import Hero from "../components/Hero.jsx";
import Features from "../components/Features.jsx";
import Downloads from "../components/Downloads.jsx";
import InstallGuide from "../components/InstallGuide.jsx";
import Changelog from "../components/Changelog.jsx";
import Footer from "../components/Footer.jsx";

export default function Home() {
  return (
    <>
      <Hero />
      <main>
        <Features />
        <Downloads />
        <InstallGuide />
        <Changelog />
      </main>
      <Footer />
    </>
  );
}
