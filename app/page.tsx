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
import { prodFontVars } from "./teste/fonts";
import "./teste/teste.css";

/*
 * Home: a versão aprovada no /teste (21/12/2026). Paleta B (âmbar),
 * hierarquia B (tese) e títulos da galeria em League Gothic, fixos e sem
 * os botões de alternar. O /teste continua com os botões para novos testes.
 */
export default function Home() {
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
      <PaletteToggle fixed />
      <SigOverBruno />
      <HierToggle fixed />
      <MaskHover />
      <FontToggle vars={prodFontVars} fixed />
    </>
  );
}
