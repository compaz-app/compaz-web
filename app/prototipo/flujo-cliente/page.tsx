// Con sesión iniciada, el prototipo muestra los compitas de la base (en pruebas, la copia); sin sesión, solo muestras.
// Los datos reales nunca se escriben en el código ni se ven sin entrar.
import { usuarioVerificado } from '@/lib/auth'
import { getCompitasActivas } from '@/lib/compitas'
import Flujo from './Flujo'

export default async function Page() {
  const { data: { user } } = await usuarioVerificado()
  const reales = user ? await getCompitasActivas() : []
  return <Flujo reales={reales} />
}
