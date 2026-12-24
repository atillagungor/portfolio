import Navbar from "@/components/Navbar";
import Hero from "@/components/Hero";
import Journey from "@/components/Journey";
import TourControls from "@/components/TourControls";
import World from "@/components/World";
import About from "@/components/About";
import Contact from "@/components/Contact";
import Projects from "@/components/Projects";
import JsonLd from "@/components/JsonLd";
import Experience from "@/components/Experience";
import CommandPalette from "@/components/CommandPalette";
import EasterEgg from "@/components/EasterEgg";
import Footer from "@/components/Footer";
import { useLocale } from "next-intl";

export default function Home() {
  const locale = useLocale();

  return (
    <>
      <JsonLd locale={locale} />
      <World />
      <TourControls />
      <CommandPalette />
      <EasterEgg />
      <Navbar />
      <Journey>
        <main className="space-y-[15vh] min-[900px]:space-y-[50vh]">
          <Hero />
          <About />
          <Experience />
          <Projects />
          <Contact />
        </main>
        <Footer />
      </Journey>
    </>
  );
}
