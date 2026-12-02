"use client";

import { useEffect, useState } from "react";
import { colors } from "@/lib/design";

export default function DashboardMockup() {
  const [bp, setBp] = useState<"mobile" | "tablet" | "wide">("mobile");

  useEffect(() => {
    const check = () => {
      const w = window.innerWidth;
      setBp(w >= 1100 ? "wide" : w >= 768 ? "tablet" : "mobile");
    };
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  const isWide = bp === "wide";
  const isDesktop = bp === "tablet" || bp === "wide";

  return (
    <section
      style={{
        backgroundColor: colors.moradoMedio,
        padding: "0 24px 64px",
      }}
    >
      <div
        style={{
          maxWidth: 1200,
          margin: "0 auto",
          display: "flex",
          flexDirection: isDesktop ? "row" : "column",
          alignItems: "center",
          justifyContent: "center",
          gap: isWide ? 56 : isDesktop ? 48 : 20,
        }}
      >
        {/* ── Left / Top: título + párrafo (tablet y mobile) ── */}
        <div style={{
          flex: 1,
          textAlign: isWide ? "right" : isDesktop ? "left" : "center",
          display: "flex",
          flexDirection: "column",
          gap: 16,
        }}>
          <h2
            style={{
              fontFamily: "var(--font-display, 'Bricolage Grotesque', sans-serif)",
              fontWeight: 800,
              fontSize: isWide ? 42 : isDesktop ? 38 : 30,
              lineHeight: 1.15,
              color: colors.blanco,
              letterSpacing: "-0.02em",
              textWrap: "balance",
              margin: 0,
            }}
          >
            Así lo ves desde donde estés
          </h2>
          {/* Párrafo: en left col para tablet y mobile, en right col para wide */}
          {!isWide && (
            <p style={{
              fontFamily: "var(--font-body, Inter, sans-serif)",
              fontSize: isDesktop ? 17 : 15,
              lineHeight: 1.65,
              color: "rgba(255,255,255,0.72)",
              margin: 0,
              maxWidth: isDesktop ? 360 : 320,
              alignSelf: isDesktop ? "flex-start" : "center",
            }}>
              Después de cada visita recibes el estado de tu familiar, en un reporte
              claro que no deja espacio para el &ldquo;¿cómo estará?&rdquo;
            </p>
          )}
        </div>

        {/* ── Center: teléfono ── */}
        <div style={{ flexShrink: 0, zoom: isDesktop ? 1 : 0.78 }}>
          <Phone />
        </div>

        {/* ── Right: párrafo solo en wide (≥1100px) ── */}
        {isWide && (
          <div style={{ flex: 1, textAlign: "left" }}>
            <p style={{
              fontFamily: "var(--font-body, Inter, sans-serif)",
              fontSize: 18,
              lineHeight: 1.7,
              color: "rgba(255,255,255,0.72)",
              margin: 0,
              maxWidth: 320,
            }}>
              Después de cada visita recibes el estado de tu familiar, en un reporte
              claro que no deja espacio para el &ldquo;¿cómo estará?&rdquo;
            </p>
          </div>
        )}
      </div>
    </section>
  );
}

/* ─── Teléfono: el reporte que ve el cliente en su portal ─────────────
   Mismo lenguaje visual que el portal real (components/ui/SeguimientoBienestar.tsx):
   tarjetas blancas con borde, notas de 1 a 5 con color, resumen sobre fondo claro.
   Colores solo desde tokens (Tailwind / lib/design.ts). Sin emojis. */

type Nota = 1 | 2 | 3 | 4 | 5;
const COLOR_NOTA: Record<Nota, string> = {
  1: "var(--color-rojo)",
  2: "var(--color-naranja)",
  3: "var(--color-amarillo)",
  4: "var(--color-verde-vivo)",
  5: "var(--color-verde)",
};

// Ocho visitas de ejemplo, de la más antigua a la más reciente. La última coincide con lo que muestran las notas.
const FECHAS = ["13 jun", "20 jun", "27 jun", "4 jul"];
const SERIES: { label: string; valores: Nota[] }[] = [
  { label: "Ánimo", valores: [3, 3, 4, 3, 4, 4, 3, 4] },
  { label: "Movilidad", valores: [3, 2, 3, 3, 3, 4, 3, 3] },
  { label: "Apetito", valores: [3, 4, 4, 4, 4, 5, 5, 5] },
  { label: "Higiene", valores: [4, 4, 3, 4, 4, 4, 4, 4] },
];
const dirDe = (v: Nota[]): "sube" | "igual" => (v[v.length - 1] > v[v.length - 2] ? "sube" : "igual");

function Linea({ valores }: { valores: Nota[] }) {
  const W = 64, H = 18, P = 3;
  const ps = valores.map((v, i) => ({ x: P + (i * (W - 2 * P)) / (valores.length - 1), y: H - P - ((v - 1) * (H - 2 * P)) / 4 }));
  const u = ps[ps.length - 1];
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true" className="mt-1 block">
      <path d={ps.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ")} fill="none" className="stroke-morado-sutil" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={u.x} cy={u.y} r="2.5" fill={COLOR_NOTA[valores[valores.length - 1]]} />
    </svg>
  );
}

function Phone() {
  return (
    <div
      className="shrink-0"
      style={{
        width: 300,
        height: 690,
        borderRadius: 44,
        backgroundColor: colors.negro,
        boxShadow: `0 0 0 2px rgba(255,255,255,0.12), 0 0 0 6px ${colors.moradoProfundo}, 0 32px 80px rgba(0,0,0,0.6)`,
        padding: 6,
      }}
    >
      <div className="flex h-full w-full flex-col overflow-hidden rounded-[38px]">
        <StatusBar />
        <NavBar />
        <Screen />
      </div>
    </div>
  );
}

function StatusBar() {
  return (
    <div className="flex shrink-0 items-center justify-between bg-morado-medio px-[18px] pb-1 pt-2.5">
      <span className="text-xs font-semibold text-blanco">10:07</span>
      <div className="flex items-center gap-[5px]" aria-hidden="true">
        <svg width="15" height="11" viewBox="0 0 15 11" fill="white">
          <rect x="0" y="7" width="3" height="4" rx="0.5" opacity="0.4" />
          <rect x="4" y="5" width="3" height="6" rx="0.5" opacity="0.6" />
          <rect x="8" y="2.5" width="3" height="8.5" rx="0.5" opacity="0.8" />
          <rect x="12" y="0" width="3" height="11" rx="0.5" />
        </svg>
        <svg width="14" height="11" viewBox="0 0 14 11" fill="none">
          <path d="M7 9a1 1 0 100-2 1 1 0 000 2z" fill="white" />
          <path d="M3.5 6.5A4.93 4.93 0 017 5.5a4.93 4.93 0 013.5 1" stroke="white" strokeWidth="1.2" strokeLinecap="round" />
          <path d="M1 4A7.93 7.93 0 017 2a7.93 7.93 0 016 2" stroke="white" strokeWidth="1.2" strokeLinecap="round" opacity="0.5" />
        </svg>
        <svg width="20" height="11" viewBox="0 0 20 11" fill="none">
          <rect x="0.5" y="0.5" width="16" height="10" rx="2.5" stroke="white" strokeOpacity="0.7" />
          <rect x="2" y="2" width="12" height="7" rx="1.5" fill="white" />
          <path d="M17.5 3.5v4a1.5 1.5 0 000-4z" fill="white" fillOpacity="0.5" />
        </svg>
      </div>
    </div>
  );
}

function NavBar() {
  return (
    <div className="flex h-9 shrink-0 items-center justify-between bg-morado-medio px-3.5">
      <span className="text-sm font-bold text-blanco">
        com<span className="text-naranja">paz</span>
      </span>
      <span className="text-[10px] font-bold text-blanco/70">Portal</span>
    </div>
  );
}

function Screen() {
  return (
    <div className="flex flex-1 flex-col gap-2 overflow-hidden bg-fondo-crudo p-2.5">
      <Compita />
      <Seguimiento />
      <Observacion />
    </div>
  );
}

/* Quién te acompaña: igual que la tarjeta de estado del portal */
function Compita() {
  return (
    <section className="rounded-2xl border border-borde bg-blanco p-3">
      <div className="flex items-center gap-2.5">
        <div aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-morado-medio text-sm font-extrabold text-blanco">A</div>
        <div className="min-w-0">
          <div className="text-[10px] text-morado-sutil">Tu compita</div>
          <div className="text-xs font-extrabold text-morado-profundo">Ana Colmenares</div>
        </div>
        <span className="ml-auto shrink-0 rounded-full bg-verde-claro px-2 py-0.5 text-[9px] font-extrabold text-verde-oscuro">Verificada</span>
      </div>
      <p className="m-0 mt-2.5 text-xs font-extrabold leading-tight text-morado-profundo">Carmen estuvo bien en la visita</p>
      <p className="m-0 mt-1 text-[10.5px] leading-snug text-morado-claro">Hoy, 4 de julio, 1 h 52 min de visita.</p>
    </section>
  );
}

/* Bienestar verificado: cuatro notas de 1 a 5 y un resumen, como en el portal */
function Seguimiento() {
  return (
    <section aria-label="Bienestar verificado" className="rounded-2xl border border-borde bg-blanco p-3">
      <h3 className="m-0 mb-2 text-xs font-extrabold text-morado-profundo">Bienestar verificado</h3>
      <div className="flex items-center gap-3 rounded-xl bg-fondo-claro px-3 py-2">
        <div className="text-3xl font-extrabold leading-none" style={{ color: COLOR_NOTA[4] }}>4,0</div>
        <div className="min-w-0">
          <p className="m-0 text-xs font-extrabold text-morado-profundo">Bien</p>
          <p className="m-0 mt-0.5 text-[10px] text-morado-claro">
            <span className="font-extrabold text-verde" aria-hidden="true">↑</span> Mejor que la visita anterior
          </p>
        </div>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-1.5">
        {SERIES.map(({ label, valores }) => {
          const nota = valores[valores.length - 1];
          const dir = dirDe(valores);
          return (
            <div key={label} className="rounded-xl border border-borde px-2.5 py-1.5">
              <p className="m-0 text-[10px] text-morado-claro">{label}</p>
              <div className="mt-0.5 flex items-baseline gap-1">
                <span className="text-xl font-extrabold leading-none" style={{ color: COLOR_NOTA[nota] }}>{nota}</span>
                <span className="text-[10px] text-morado-sutil">/5</span>
                <span className={`ml-auto text-xs font-extrabold ${dir === "sube" ? "text-verde" : "text-morado-sutil"}`} aria-label={dir === "sube" ? "subió" : "igual"}>
                  {dir === "sube" ? "↑" : "→"}
                </span>
              </div>
              <Linea valores={valores} />
            </div>
          );
        })}
      </div>

      <p className="m-0 mb-1 mt-2.5 text-[11px] font-extrabold text-morado-profundo">Últimas 8 visitas</p>
      {SERIES.map(({ label, valores }) => (
        <div key={label} className="mb-[2px] flex items-center gap-[2px]">
          <span className="w-[52px] shrink-0 text-[9px] text-morado-claro">{label}</span>
          {valores.map((n, i) => (
            <span key={i} className="h-[14px] min-w-0 flex-1 rounded-[3px]" style={{ backgroundColor: COLOR_NOTA[n] }} />
          ))}
        </div>
      ))}
      <div className="ml-[54px] flex justify-between text-[8px] text-morado-sutil"><span>{FECHAS[0]}</span><span>{FECHAS[3]}</span></div>
      <div className="mt-1 flex items-center gap-1 text-[8px] text-morado-sutil" aria-hidden="true">
        <span>Bajo</span>
        {([1, 2, 3, 4, 5] as Nota[]).map((v) => <span key={v} className="h-1.5 w-3 rounded-sm" style={{ backgroundColor: COLOR_NOTA[v] }} />)}
        <span>Excelente</span>
      </div>
    </section>
  );
}

/* Observación del hogar: aviso de advertencia, como Aviso (tono advertencia, compacto) */
function Observacion() {
  return (
    <div role="note" className="rounded-xl border border-amarillo-marca bg-amarillo-claro px-3 py-2 text-ambar-oscuro">
      <p className="m-0 text-[11px] font-extrabold">Observación del hogar</p>
      <p className="m-0 mt-1 text-[10.5px] font-semibold leading-snug">
        Bombillo quemado en la sala. La lámpara principal no enciende.
      </p>
    </div>
  );
}
