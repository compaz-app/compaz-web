// Texto de la declaración de veracidad, sin dependencias de servidor para poder usarlo también en el formulario del navegador.
// La versión y el texto viven aquí (una sola fuente); lib/verificacion-compita.ts los reexporta para el servidor.
export const DECLARACION_VERSION = 'provisional-1'
export const DECLARACION_PROVISIONAL = DECLARACION_VERSION.startsWith('provisional')
/** PROVISIONAL: redactado por el sistema, pendiente de revisión por un abogado antes de abrir al público (CLAUDE.md sección 6). */
export const DECLARACION_TEXTO =
  'Declaro bajo mi responsabilidad que todos los datos y documentos que entrego a Compaz son verdaderos, completos y actuales, y que me pertenecen: ' +
  'mi cédula, mi certificado de antecedentes penales, mis redes sociales y las referencias laborales que indico. ' +
  'Autorizo a Compaz a verificarlos, incluso contactando a mis referencias. ' +
  'Entiendo que si alguno es falso, ajeno o está alterado, Compaz puede excluirme de la plataforma sin previo aviso y reclamar los daños que ello cause, ' +
  'y que además podré responder civil y penalmente conforme a las leyes de la República Bolivariana de Venezuela.'
