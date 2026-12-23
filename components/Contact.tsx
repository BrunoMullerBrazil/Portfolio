"use client";

import { useState } from "react";
import { withBasePath } from "@/lib/basePath";
import { useLanguage, t } from "@/lib/LanguageContext";

const EMAIL = "contato@aue.productions";

const CHANNELS = [
  { href: "https://instagram.com/aue.produ", label: "Instagram", value: "@aue.produ" },
  { href: "https://linkedin.com/in/bpmuller", label: "LinkedIn", value: "bpmuller" },
];

const LEAD = {
  pt: "Me escreva com uma frase sobre o projeto. A conversa começa daí.",
  en: "Send me one sentence about the project. We take it from there.",
};
const COPY_LABEL = { pt: "Abrir e copiar", en: "Open and copy" };
const COPIED_LABEL = { pt: "Copiado!", en: "Copied!" };

export default function Contact() {
  const { lang } = useLanguage();
  const [copied, setCopied] = useState(false);

  // mailto: links fail silently on phones with no mail client configured —
  // copy the address too so there's always a visible fallback.
  function handleEmailClick() {
    navigator.clipboard?.writeText(EMAIL).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  return (
    <section
      id="contact"
      data-scene="05"
      data-scene-label={t({ pt: "Contato", en: "Contact" }, lang)}
    >
      <h2 className="contact-hl reveal">
        {/* o adesivo parece botão, então é um: mesma ação do email */}
        <a href={"mailto:" + EMAIL} className="contact-hl-link" onClick={handleEmailClick}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            data-depth="0.06"
            className="contact-hl-img"
            src={withBasePath("/assets/logos/vamos.webp")}
            alt={t({ pt: "Vamos trabalhar juntos: escrever um email", en: "Let's work together: send an email" }, lang)}
          />
        </a>
      </h2>
      <div className="contact-body" data-belt>
        <p className="contact-lead reveal">{t(LEAD, lang)}</p>
        <a href={"mailto:" + EMAIL} className="cmail reveal reveal-d1" onClick={handleEmailClick}>
          <span className="cmail-top">
            <span>Email</span>
            <span className={"cmail-hint" + (copied ? " ok" : "")} aria-live="polite">
              {t(copied ? COPIED_LABEL : COPY_LABEL, lang)}
            </span>
          </span>
          <span className="cmail-val">{EMAIL}</span>
        </a>
        <div className="cchans reveal reveal-d2">
          {CHANNELS.map((l) => (
            <a key={l.href} href={l.href} target="_blank" rel="noopener" className="cchan">
              <span className="cchan-lbl">{l.label}</span>
              <span className="cchan-val">
                {l.value}
                <i aria-hidden="true">↗</i>
              </span>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
