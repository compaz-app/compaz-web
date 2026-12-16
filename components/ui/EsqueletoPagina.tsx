// Lo que se ve mientras el servidor prepara una pantalla del portal o de un formulario: bloques grises en lugar de una página en blanco.
export default function EsqueletoPagina({ tarjetas = 3 }: { tarjetas?: number }) {
  const barra = 'animate-pulse rounded-lg bg-borde/60'
  return (
    <main role="status" aria-live="polite" aria-label="Cargando" className="mx-auto max-w-2xl space-y-4 px-4 pb-24 pt-6">
      <div className={`${barra} h-8 w-56`} />
      <div className={`${barra} h-5 w-full max-w-md`} />
      {Array.from({ length: tarjetas }, (_, i) => (
        <div key={i} className="space-y-3 rounded-xl border border-borde bg-blanco p-4">
          <div className={`${barra} h-5 w-2/5`} />
          <div className={`${barra} h-4 w-full`} />
          <div className={`${barra} h-4 w-3/4`} />
        </div>
      ))}
      <span className="sr-only">Cargando la pantalla...</span>
    </main>
  )
}
