import type { Metadata } from "next";
import NavDark from "@/components/NavDark";
import Hero from "@/components/Hero";
import WorkStack from "@/components/WorkStack";
import About from "@/components/About";
import ServicesFX30 from "@/components/ServicesFX30";
import Contact from "@/components/Contact";
import Footer from "@/components/Footer";
import LoopBridge from "@/components/LoopBridge";
import PaletteToggle from "@/components/PaletteToggle";
import SigOverBruno from "@/components/SigOverBruno";
import HierToggle from "@/components/HierToggle";
import MaskHover from "@/components/MaskHover";
import FontToggle from "@/components/FontToggle";
import { testFontVars } from "./fonts";
import "./teste.css";

// Página de teste: clone da home com os trabalhos em telas empilhadas e o
// botão de paleta. Fora do Google e do sitemap.
export const metadata: Metadata = {
  title: "Teste",
  robots: { index: false, follow: false },
};

export default function Teste() {
  return (
    <>
      <NavDark />
      <Hero />
      <WorkStack />
      <About />
      <ServicesFX30 />
      <Contact />
      <Footer />
      <LoopBridge />
      <PaletteToggle />
      <SigOverBruno />
      <HierToggle />
      <MaskHover />
      <FontToggle vars={testFontVars} />
    </>
  );
}
