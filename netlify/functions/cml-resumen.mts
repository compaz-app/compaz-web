// Netlify Scheduled Function: una vez al día, 13:00 UTC (8 am de Nueva York en invierno, 9 am en verano)
import type { Config } from '@netlify/functions'
import { llamarCron } from '../lib/cron'

export const config: Config = { schedule: '0 13 * * *' }

export default async function () {
  await llamarCron('cml-resumen')
}
