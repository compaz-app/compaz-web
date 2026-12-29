import type { NextConfig } from "next";

// La dirección de Supabase (conexiones del navegador y tiempo real) sale de NEXT_PUBLIC_SUPABASE_URL, no se escribe a mano: así cambiar de proyecto
// de Supabase (o volver atrás) es solo cambiar la variable. tests/88-csp-supabase.test.ts vigila que no vuelva a quedar una dirección fija.
const SUPABASE_ORIGEN = (() => { try { return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").origin } catch { return "" } })()
const SUPABASE_CONEXIONES = SUPABASE_ORIGEN ? `${SUPABASE_ORIGEN} ${SUPABASE_ORIGEN.replace(/^https:/, "wss:")}` : ""

// Headers de seguridad definidos aquí como fuente de verdad única.
// Con @netlify/plugin-nextjs, los [[headers]] de netlify.toml se aplican
// a TODAS las respuestas (incluidas páginas dinámicas), así que duplicarlos
// ahí haría que el navegador recibiera dos cabeceras CSP. Solo se usan aquí.
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Strict-Transport-Security",
    value: "max-age=31536000; includeSubDomains",
  },
  {
    key: "Permissions-Policy",
    value: 'camera=(self "https://*.daily.co"), microphone=(self "https://*.daily.co"), geolocation=()',
  },
  {
    key: "Content-Security-Policy",
    value:
      "default-src 'self'; " +
      `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""} https://connect.facebook.net https://challenges.cloudflare.com https://www.googletagmanager.com https://www.google-analytics.com https://www.clarity.ms https://*.clarity.ms; ` +
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " +
      "font-src 'self' https://fonts.gstatic.com; " +
      "img-src 'self' data: blob: https:; " +
      "frame-src https://challenges.cloudflare.com https://www.youtube.com https://*.daily.co; " +
      `connect-src 'self' https://www.facebook.com https://challenges.cloudflare.com https://www.google-analytics.com https://analytics.google.com https://www.clarity.ms https://*.clarity.ms ${SUPABASE_CONEXIONES} wss://realtime.supabase.co https://api.daily.co https://*.daily.co wss://*.daily.co; ` +
      "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'",
  },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Permite una segunda instancia local (demo) con su propia carpeta de compilación (scripts/demo/arrancar.sh). Sin la variable no cambia nada.
  ...(process.env.NEXT_DIST_DIR ? { distDir: process.env.NEXT_DIST_DIR } : {}),
  // Contexto de Netlify en la compilación (production, deploy-preview, branch-deploy). No es secreto. Lo usa lib/site.ts para que el login
  // de un deploy preview vuelva al preview en lugar de a micompaz.com. En producción vale «production» y no cambia nada.
  env: { COMPAZ_CONTEXTO_DESPLIEGUE: process.env.CONTEXT ?? "" },
  images: {
    // AVIF primero (pesa menos) y WebP de respaldo. Las fotos de los compitas viven en el almacenamiento público de Supabase: se optimizan (tamaño exacto y formato
    // moderno) en vez de bajar la original. La dirección sale de la misma variable que usa la CSP, no se escribe a mano.
    formats: ["image/avif", "image/webp"],
    remotePatterns: SUPABASE_ORIGEN ? [{ protocol: "https", hostname: new URL(SUPABASE_ORIGEN).hostname, pathname: "/storage/v1/object/public/**" }] : [],
    minimumCacheTTL: 60 * 60 * 24 * 30,
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
