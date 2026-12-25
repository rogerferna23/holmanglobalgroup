import { useEffect, useRef, useState } from "react";
import { CLARIDAD_WA_URL } from "@/lib/config";
import { ArrowRightIcon } from "./icons";
import { Reveal } from "./reveal";

function useCounter(target: number, suffix = "+", duration = 1600) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [text, setText] = useState("0");

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      setText(target >= 100 ? `${target}${suffix}` : `${target}`);
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        const start = performance.now();
        const tick = (now: number) => {
          const t = Math.min(1, (now - start) / duration);
          const eased = 1 - Math.pow(1 - t, 3);
          const v = Math.round(target * eased);
          setText(target >= 100 ? `${v}${suffix}` : `${v}`);
          if (t < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
        io.unobserve(el);
      },
      { threshold: 0.5 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [target, suffix, duration]);

  return [ref, text] as const;
}

export function Hero() {
  const [elefante, setElefante] = useState(false);
  const [marcasRef, marcasText] = useCounter(180);
  const [pilaresRef, pilaresText] = useCounter(3);

  return (
    <header className="hero">
      <div className="shell hero-content">
        <div className="hero-escena">
      {/* Retrato en círculo: al pasar el cursor (o al tocarlo en el celular)
          aparece el elefante. La foto va primero; el elefante nunca sale antes. */}
      <div
        className={`hero-circulo${elefante ? " con-elefante" : ""}`}
        onClick={() => setElefante((v) => !v)}
      >
        <img
          src="/holman.webp"
          alt="Holman Orjuela, fundador de Holman Global Group"
          width={1086}
          height={1448}
          fetchPriority="high"
          className="hero-circulo-holman"
        />
        <img
          src="/portada/hero-elefante.webp"
          alt=""
          width={900}
          height={900}
          className="hero-circulo-elefante"
        />
      </div>
        <div className="hero-titulo">
        <Reveal className="hero-eyebrow">
          <span className="heart" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 21s-7.5-4.6-9.6-9.1C1 8.5 3.4 5 6.8 5c2 0 3.5 1 5.2 3 1.7-2 3.2-3 5.2-3 3.4 0 5.8 3.5 4.4 6.9C19.5 16.4 12 21 12 21z" />
            </svg>
          </span>
          <span className="eyebrow">Corazón de Elefante · Est. 2024</span>
        </Reveal>

        <Reveal as="h1" className="display hero-title">
          Sentido.
          <br />
          <span className="gold">Marca.</span>
          <br />
          <span className="thin">Sistema.</span>
        </Reveal>
        </div>
        <div className="hero-cuerpo">
        <Reveal as="p" className="hero-sub hero-sub-stairs">
          <span>Creemos que todo ser humano</span>
          <span>puede vivir de aquello que ama.</span>
          <span>Nosotros te mostramos el camino.</span>
        </Reveal>

        {/* Lo que la persona se lleva (nov 2026): las tres promesas en concreto. */}
        <Reveal as="ul" className="hero-promesa">
          <li>Claridad para saber qué ofrecer.</li>
          <li>Una marca que conecte.</li>
          <li>Un sistema que venda.</li>
        </Reveal>

        <Reveal className="hero-actions">
          <a
            href={CLARIDAD_WA_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-primary"
          >
            Agenda tu Sesión de Claridad
            <ArrowRightIcon className="arrow" />
          </a>
          <a href="#proceso" className="btn btn-ghost">
            Conoce el camino
          </a>
        </Reveal>
        <Reveal as="p" className="hero-nota">
          Gratis · 45 minutos · Sales con tu siguiente paso claro
        </Reveal>
        </div>
        </div>

        <Reveal className="hero-stats">
          <div className="hero-stat">
            <div ref={marcasRef} className="num">
              {marcasText}
            </div>
            <div className="lbl">+180 Procesos de claridad y transformación</div>
          </div>
          <div className="hero-stat">
            <div ref={pilaresRef} className="num">
              {pilaresText}
            </div>
            <div className="lbl">Pilares<br />Sentido · Marca · Sistema</div>
          </div>
          <div className="hero-stat">
            <div className="num">∞</div>
            <div className="lbl">Posibilidades cuando hay propósito</div>
          </div>
        </Reveal>
      </div>
    </header>
  );
}
