// Netlify Scheduled Function: cada hora en el minuto 25 (después de la sincronización del CMC del minuto 10).
// Avisa de familias nuevas del CML sin responsable. Ver lib/cml-alerta.ts.
import type { Config } from '@netlify/functions'
import { llamarCron } from '../lib/cron'

export const config: Config = { schedule: '25 * * * *' }

export default async function () {
  await llamarCron('cml-sin-responsable')
}
