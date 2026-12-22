// Zona horaria de la familia a partir de su teléfono (CML). Función PURA: la usan el servidor y la ficha.
// EE. UU. (+1): por código de área. La tabla se generó con los datos de husos de libphonenumber (biblioteca de Google) y,
// donde un código abarca dos zonas, se eligió la de la mayoría de la población. El código de área dice dónde se sacó el
// número, no dónde vive hoy la persona: por eso la ficha permite corregirla a mano (zona manual, que siempre manda).
// Europa: por prefijo de país. Mercado de Compaz: EE. UU. y Europa; el resto queda sin zona y la ficha pide revisarla.

const POR_ZONA: Record<string, string> = {
  'America/Anchorage': '907',
  'America/Boise': '208 986',
  'America/Chicago': '205 210 214 217 218 224 225 228 235 251 254 256 262 274 281 308 309 312 314 316 318 319 320 325 327 331 334 337 346 353 361 402 405 409 414 417 423 430 432 447 464 469 479 501 504 507 512 515 531 534 539 557 563 572 573 580 601 605 608 612 615 618 620 629 630 636 641 651 659 660 662 682 689 701 708 712 713 715 726 730 731 737 763 769 773 779 785 806 815 816 817 830 832 847 870 872 901 903 913 918 920 931 936 938 940 945 952 956 972 975 979 985',
  'America/Denver': '303 307 385 406 435 505 575 719 720 748 801 915 970 983',
  'America/Los_Angeles': '206 209 213 253 279 310 323 341 350 360 369 408 415 424 425 442 458 503 509 510 530 541 559 562 564 619 626 628 650 657 661 669 702 707 714 725 738 747 760 775 805 818 820 831 840 858 909 916 925 949 951 971',
  'America/New_York': '201 202 203 207 212 215 216 219 220 223 227 229 231 234 239 240 248 252 260 267 269 270 272 276 283 301 302 304 305 313 315 317 321 324 326 329 330 332 336 339 347 351 352 363 364 380 386 401 404 407 410 412 413 419 434 440 443 445 448 463 470 472 475 478 484 502 508 513 516 517 518 540 551 561 567 570 571 574 582 585 586 603 606 607 609 610 614 616 617 631 640 645 646 656 667 678 680 681 686 703 704 706 716 717 718 724 727 728 732 734 740 743 754 757 762 765 770 771 772 774 781 786 802 803 804 810 812 813 814 821 826 828 835 838 839 843 845 848 850 854 856 857 859 860 862 863 864 865 878 904 906 908 910 912 914 917 919 929 930 934 937 941 943 947 948 954 959 973 978 980 984 989',
  'America/Phoenix': '480 520 602 623 928',
  'Pacific/Honolulu': '808',
}

const CODIGOS_EEUU = new Map<string, string>()
for (const [zona, codigos] of Object.entries(POR_ZONA)) for (const c of codigos.split(' ')) CODIGOS_EEUU.set(c, zona)

/** Prefijos europeos (país → zona continental) y su nombre corto para la pantalla. */
const EUROPA: [string, string, string][] = [
  ['351', 'Europe/Lisbon', 'Portugal'], ['353', 'Europe/Dublin', 'Irlanda'], ['352', 'Europe/Luxembourg', 'Luxemburgo'], ['356', 'Europe/Malta', 'Malta'],
  ['358', 'Europe/Helsinki', 'Finlandia'], ['30', 'Europe/Athens', 'Grecia'], ['31', 'Europe/Amsterdam', 'Países Bajos'], ['32', 'Europe/Brussels', 'Bélgica'],
  ['33', 'Europe/Paris', 'Francia'], ['34', 'Europe/Madrid', 'España'], ['36', 'Europe/Budapest', 'Hungría'], ['39', 'Europe/Rome', 'Italia'],
  ['40', 'Europe/Bucharest', 'Rumanía'], ['41', 'Europe/Zurich', 'Suiza'], ['43', 'Europe/Vienna', 'Austria'], ['44', 'Europe/London', 'Reino Unido'],
  ['45', 'Europe/Copenhagen', 'Dinamarca'], ['46', 'Europe/Stockholm', 'Suecia'], ['47', 'Europe/Oslo', 'Noruega'], ['48', 'Europe/Warsaw', 'Polonia'],
  ['49', 'Europe/Berlin', 'Alemania'],
]

/** Deja solo los dígitos con prefijo de país. Acepta los formatos reales de la hoja: «+15513315439», «7864292362»
 *  (10 dígitos sin prefijo, se asume EE. UU.), «12393757892» (11 con el 1) y «+034603297138» (cero de más tras el +). */
export function normalizarTelefono(telefono: string): string {
  const crudo = telefono.trim()
  let d = crudo.replace(/\D/g, '')
  if (crudo.startsWith('00')) d = d.slice(2)
  else if (crudo.startsWith('+0')) d = d.replace(/^0+/, '')
  if (!crudo.startsWith('+') && !crudo.startsWith('00') && d.length === 10) d = '1' + d
  return d
}

export type ZonaTelefono = { zona: string; segura: boolean }

/** Zona IANA deducida del teléfono, o null si no se reconoce. `segura` es false en EE. UU. (el número puede ser de otro estado). */
export function zonaPorTelefono(telefono: string): ZonaTelefono | null {
  const d = normalizarTelefono(telefono)
  if (d.length === 11 && d.startsWith('1')) {
    const zona = CODIGOS_EEUU.get(d.slice(1, 4))
    return zona ? { zona, segura: false } : null
  }
  for (const [prefijo, zona] of EUROPA) if (d.startsWith(prefijo)) return { zona, segura: true }
  return null
}

/** Zonas de EE. UU. que se ofrecen para corregir a mano. */
export const ZONAS_EEUU = [
  { zona: 'America/New_York', nombre: 'Este de EE. UU.' },
  { zona: 'America/Chicago', nombre: 'Centro de EE. UU.' },
  { zona: 'America/Denver', nombre: 'Montaña de EE. UU.' },
  { zona: 'America/Phoenix', nombre: 'Arizona' },
  { zona: 'America/Los_Angeles', nombre: 'Pacífico de EE. UU.' },
] as const

const ETIQUETAS: Record<string, string> = {
  'America/New_York': 'Este EE. UU.', 'America/Chicago': 'Centro EE. UU.', 'America/Denver': 'Montaña EE. UU.', 'America/Boise': 'Montaña EE. UU.',
  'America/Phoenix': 'Arizona', 'America/Los_Angeles': 'Pacífico EE. UU.', 'America/Anchorage': 'Alaska', 'Pacific/Honolulu': 'Hawái',
  ...Object.fromEntries(EUROPA.map(([, z, pais]) => [z, pais])),
}

/** Nombre corto de la zona para la pantalla: «Centro EE. UU.», «España»… */
export function etiquetaZona(zona: string): string {
  return ETIQUETAS[zona] ?? zona.split('/').pop()!.replace(/_/g, ' ')
}

export const esZonaEeuu = (zona: string) => zona.startsWith('America/') || zona === 'Pacific/Honolulu'
