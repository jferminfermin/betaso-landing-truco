/* Landing de Truco · prototipo móvil · v2 (la v1 es el commit a77e6c5 de este repo).
 *
 * Un solo escenario fijo con "actores" (cartas, mesa, burbujas…) que se mueven según el scroll,
 * y texto fijo (sticky) por escena que cambia por pasos. El fondo es una capa fija cuyo color se
 * interpola con el scroll: no hay cortes entre secciones.
 *
 * Unidades: el tiempo se mide en PANTALLAS de scroll (scrollY / alto de pantalla). Cada escena
 * dura `data-largo` pantallas y queda fija `largo − 1`; `v` es el tiempo dentro de la escena.
 * Las posiciones: x en anchos de columna (0 = centro), y en altos de pantalla (0 = centro).
 */
(() => {
  'use strict'

  // ── Datos de ejemplo (en la app vienen del backend) ────────────────────────────────────────
  const PRECIO = 'Bs. 110,00'      // entrada de la mesa más barata
  const JUGANDO = 238            // personas compitiendo ahora
  const DESTINOS = {             // el prototipo no navega: avisa a dónde iría
    invitado: { url: 'https://elbetaso.com/truco', texto: 'el lobby de truco como invitado (mesas gratis)' },
    registro: { url: 'https://elbetaso.com/?registro', texto: 'el registro' },
  }
  const CTA = {
    gratis: { texto: 'Competir gratis', nota: 'Sin registro · Mesas gratis', destino: 'invitado' },
    aprender: { texto: 'Aprender gratis', nota: 'Tutorial gratis · Sin registro', destino: 'invitado' },
    entrada: { texto: `Competir desde ${PRECIO}`, nota: '+18 · Te registras y compites', destino: 'registro' },
    final: { texto: '¡Ir a competir!', nota: '+18 · Te registras y compites', destino: 'registro' },
  }

  // ── Sprite de cartas (orden de _build/sprite.mjs) ──────────────────────────────────────────
  const CARTAS = [
    'espada-1', 'basto-1', 'espada-7', 'oro-7', 'copa-11', 'copa-10',
    'espada-2', 'copa-3', 'oro-3', 'oro-1', 'oro-12', 'espada-6',
    'basto-5', 'oro-5', 'basto-4', 'copa-4', 'reverso',
  ]
  const SPRITE_COLS = 6, SPRITE_FILAS = 3
  const posSprite = (cara) => {
    const i = CARTAS.indexOf(cara)
    return `${(i % SPRITE_COLS) * 100 / (SPRITE_COLS - 1)}% ${Math.floor(i / SPRITE_COLS) * 100 / (SPRITE_FILAS - 1)}%`
  }
  const IDS_CARTAS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'P', 'Q']

  // ── Formaciones: dónde está cada actor en un momento quieto ────────────────────────────────
  // Un actor que no aparece en una formación se oculta. Las props que no se dan se heredan de la
  // formación anterior, salvo o (1), g, l y hl (0), que valen solo para esa formación.
  const R = 'reverso'
  const fuera = (ids) => Object.fromEntries(ids.map((id, i) => [id, {
    x: (i % 2 ? 1 : -1) * .95, y: -.25 + (i % 4) * .14, r: (i % 2 ? 1 : -1) * 50, o: 0, d: i * .03,
  }]))
  const mano = (ids, caras, y = .28, s = .8, sep = .22) => Object.fromEntries(ids.map((id, i) => [id, {
    cara: caras[i], x: (i - 1) * sep, y: y + (i === 1 ? -.005 : 0), r: (i - 1) * 8, s, z: 5 + i, d: i * .04,
  }]))
  const dorsos = (ids, y = -.05, s = .5, sep = .1) => Object.fromEntries(ids.map((id, i) => [id, {
    cara: R, x: (i - 1) * sep, y: y + (i === 1 ? -.005 : 0), r: (i - 1) * 6, s, z: 2 + i,
  }]))
  const mazo = (ids, x, y, s) => Object.fromEntries(ids.map((id, i) => [id, {
    cara: R, x: x + i * .002, y: y - i * .004, r: ((i * 7) % 5) - 2, s, z: 1 + i, d: i * .02,
  }]))
  const COLUMNA = [-.26, 0, .26]
  const enMesa = (col, cara, rival) => rival
    ? { cara, x: COLUMNA[col], y: .07, r: -5, s: .6, z: 3 }
    : { cara, x: COLUMNA[col], y: .14, r: 5, s: .62, z: 4 }

  const F = {}
  F.heroe = {
    E: { cara: R, x: -.15, y: -.17, r: -8, s: 1.12, z: 1 },
    F: { cara: R, x: .15, y: -.17, r: 8, s: 1.12, z: 2 },
    A: { cara: 'espada-1', x: -.27, y: -.12, r: -15, s: 1.22, z: 3 },
    D: { cara: 'oro-7', x: .27, y: -.12, r: 15, s: 1.22, z: 4 },
    H: { cara: 'copa-11', x: 0, y: -.16, r: 0, s: 1.34, z: 5 },
  }
  F.mesaA = {
    mesa: { x: 0, y: .13, s: 1, z: 0 },
    libreta: { x: .27, y: -.07, r: 7, z: 20 },
    A: { cara: 'espada-1', x: -.24, y: .1, r: -24, s: .8, z: 3 },
    H: { cara: 'copa-11', x: .03, y: .05, r: 12, s: .8, z: 4 },
    D: { cara: 'oro-7', x: .25, y: .16, r: 28, s: .8, z: 5 },
    E: { cara: R, x: -.04, y: .2, r: -4, s: .8, z: 1 },
    F: { cara: R, x: -.02, y: .195, r: 5, s: .8, z: 2 },
  }
  F.mesaB = {
    telefono: { x: 0, y: .13, s: 1, z: 0 },
    mesa: { x: 0, y: .13, s: .48, z: 1 },
    'marcador-mini': { x: 0, y: -.06, z: 20 },
    ...dorsos(['E', 'F', 'B'], .02, .38, .075),
    A: { cara: 'espada-1', x: -.09, y: .27, r: -8, s: .44, z: 5 },
    H: { cara: 'copa-11', x: 0, y: .265, r: 0, s: .44, z: 6 },
    D: { cara: 'oro-7', x: .09, y: .27, r: 8, s: .44, z: 7 },
  }
  F.basA = {
    mesa: { x: 0, y: .13, s: 1.02, z: 0 },
    telefono: { s: 1.5, o: 0 },
    ...dorsos(['E', 'F', 'B']),
    ...mano(['A', 'H', 'D'], ['oro-7', 'basto-4', 'copa-3']),
  }
  F.basV1 = { ...F.basA, E: enMesa(0, 'oro-12', true), A: enMesa(0, 'oro-7'), 'sello-1': { x: -.15, y: 0, z: 30 } }
  F.basV2 = { ...F.basV1, F: enMesa(1, 'basto-1', true), H: enMesa(1, 'basto-4'), 'sello-2': { x: .11, y: 0, z: 30 } }
  F.basV3 = {
    ...F.basV2, B: enMesa(2, 'espada-2', true), D: enMesa(2, 'copa-3'),
    'sello-3': { x: .37, y: 0, z: 30 }, 'mano-tuya': { x: 0, y: .29, z: 30 },
  }
  const MAZO = ['A', 'B', 'C', 'D', 'E', 'F', 'H', 'I', 'P', 'Q']
  F.mazo = { ...mazo(MAZO, -.17, .08, 1), G: { cara: R, x: -.15, y: .04, r: 0, s: 1, z: 15 } }
  F.vira = { ...mazo(MAZO, -.2, .08, 1), G: { cara: 'copa-4', x: .2, y: .07, r: 0, s: 1, z: 15, l: 1, lt: 'Vira' } }
  F.piezas = {
    ...mazo(['A', 'B', 'C', 'D', 'E', 'F', 'P', 'Q'], .36, .3, .45),
    G: { cara: 'copa-4', x: 0, y: .25, r: 0, s: .58, z: 15, l: 1, lt: 'Vira' },
    H: { cara: 'copa-11', x: -.19, y: .03, r: -6, s: .92, z: 16, g: 1, l: 1, lt: 'Perico' },
    I: { cara: 'copa-10', x: .19, y: .03, r: 6, s: .92, z: 16, g: 1, l: 1, lt: 'Perica' },
  }
  const ORDEN = [
    ['H', 'copa-11', 'Perico'], ['I', 'copa-10', 'Perica'], ['A', 'espada-1', 'Espadilla'], ['B', 'basto-1', 'Bastillo'],
    ['C', 'espada-7', '7 de espadas'], ['D', 'oro-7', '7 de oros'], ['E', 'copa-3', 'Los 3'], ['F', 'espada-2', 'Los 2'],
    ['P', 'oro-1', 'As de oro y de copa'], ['Q', 'oro-12', 'Los reyes'],
  ]
  // Filas del orden de cartas: medidas desde arriba (el texto mide lo mismo en px en cualquier pantalla) más una
  // parte en pantallas, para que las etiquetas de dos líneas no se encimen y la última fila no llegue al botón.
  const ESC_Y = [-.42, -.305, -.19], ESC_DY = [195, 225, 271]
  F.escalera = {
    ...Object.fromEntries(ORDEN.map(([id, cara, nombre], i) => [id, {
      cara, x: [-.33, -.11, .11, .33][i % 4], y: ESC_Y[Math.floor(i / 4)], dy: ESC_DY[Math.floor(i / 4)],
      r: 0, s: .52, z: 10 + i, l: 1, lt: `${i + 1}. ${nombre}`, d: i * .025,
    }])),
    G: { cara: 'copa-4', x: .35, y: -.5, dy: 160, r: 0, s: .42, z: 9, l: 1, lt: 'Vira' },
    resto: { x: .22, y: ESC_Y[2], dy: ESC_DY[2], z: 5 },
  }
  F.reto = fuera(['H', 'I', 'A', 'B', 'C', 'D', 'E', 'F', 'P', 'Q', 'G'])
  const SOBRAN_ENVIDO = ['C', 'D', 'F', 'G', 'H', 'I', 'P', 'Q']
  F.envMano = {
    ...fuera(SOBRAN_ENVIDO),
    ...mano(['A', 'B', 'E'], ['espada-7', 'espada-6', 'oro-3'], .08, 1.1, .23),
    contador: { x: 0, y: .3, o: 0, n: 0 },
  }
  F.envSuma = {
    A: { cara: 'espada-7', x: -.12, y: .06, r: -5, s: 1.05, z: 5, g: 1 },
    B: { cara: 'espada-6', x: .05, y: .055, r: 4, s: 1.05, z: 6, g: 1 },
    E: { cara: 'oro-3', x: .32, y: .14, r: 14, s: .9, z: 4, o: .35 },
    contador: { x: 0, y: .28, n: 33, z: 30 },
    'b-envido': { x: -.24, y: -.07, z: 30 },
    'b-quiero': { x: .24, y: -.03, z: 30 },
  }
  F.flor = {
    ...mano(['A', 'B', 'E'], ['oro-1', 'oro-5', 'oro-7'], .07, 1.1, .23),
    'flor-chip': { x: 0, y: .27, z: 30 },
  }
  for (const id of ['A', 'B', 'E']) F.flor[id] = { ...F.flor[id], g: 1, d: 0 }
  F.privo = {
    falta: { x: 0, y: -.09, z: 30 },
    comparacion: { x: 0, y: .0, z: 30 },
    ...mano(['A', 'B', 'E'], ['espada-1', 'espada-6', 'oro-12'], .26, .7, .18),
  }
  F.privo2 = { ...F.privo, 'b-privo': { x: .16, y: .085, z: 31 }, decision: { x: 0, y: .16, z: 30 } }
  F.subeA = { ...fuera(['A', 'B', 'E']), escalera: { x: 0, y: .07, p: 0 } }
  F.subeB = { escalera: { x: 0, y: .07, p: 1 } }
  F.pReparto = {
    mesa: { x: 0, y: .13, s: 1.02, z: 0 },
    renzo: { x: -.33, y: -.055, z: 20 },
    G: { cara: 'copa-4', x: .37, y: -.06, r: 0, s: .42, z: 2, l: 1, lt: 'Vira' },
    ...dorsos(['D', 'E', 'F'], -.05, .48, .1),
    ...mano(['A', 'B', 'C'], ['espada-7', 'espada-6', 'oro-3']),
  }
  F.pEnvido = {
    ...F.pReparto,
    A: { ...F.pReparto.A, y: .245, g: 1 }, B: { ...F.pReparto.B, y: .24, g: 1 },
    'p-envido': { x: -.22, y: .12, z: 30 },
  }
  F.pQuiero = { ...F.pReparto, 'p-quiero': { x: .2, y: .03, z: 30 }, 'p-envido-res': { x: 0, y: .14, z: 30 } }
  F.pV1 = {
    ...F.pReparto,
    A: { cara: 'espada-7', x: -.11, y: .28, r: -5, s: .8, z: 5 }, B: { cara: 'espada-6', x: .11, y: .28, r: 5, s: .8, z: 6 },
    C: enMesa(0, 'oro-3'), D: enMesa(0, 'basto-1', true), 'p-sello-1': { x: -.15, y: 0, z: 30 },
  }
  F.pV2 = {
    ...F.pV1,
    A: { cara: 'espada-7', x: 0, y: .28, r: 0, s: .8, z: 5 },
    E: enMesa(1, 'basto-5', true), B: enMesa(1, 'espada-6'), 'p-sello-2': { x: .11, y: 0, z: 30 },
  }
  F.pTruco = {
    ...F.pV2,
    A: { cara: 'espada-7', x: 0, y: .255, r: 0, s: .86, z: 5, g: 1 },
    'p-truco': { x: -.29, y: .25, z: 30 }, 'p-quiero-2': { x: .24, y: .05, z: 30 },
  }
  F.pV3 = {
    ...F.pV2,
    A: enMesa(2, 'espada-7'), F: enMesa(2, 'oro-12', true),
    'p-sello-3': { x: .37, y: 0, z: 30 }, 'p-final': { x: 0, y: .29, z: 30 },
  }
  F.real1 = {
    ...fuera(['A', 'B', 'C', 'D', 'E', 'F', 'G']), mesa: { s: 1.15, o: 0 },
    'real-1': { x: 0, y: .085, r: 0, s: 1, z: 5 }, 'real-nota': { x: .22, y: -.175, r: 6, z: 10 },
  }
  F.real2 = {
    'real-1': { x: -.62, y: .1, r: -10, s: .9, z: 4, o: 0 },
    'real-2': { x: 0, y: .085, r: 0, s: 1, z: 5 }, 'real-nota': { x: .22, y: -.175, r: 6, z: 10 },
  }
  F.online = {}
  F.reloj0 = { reloj: { x: 0, y: .1, p: 0 } }
  F.reloj1 = { reloj: { x: 0, y: .1, p: 1 }, reserva: { x: 0, y: .27, z: 5 } }
  F.reacciones = { reacciones: { x: 0, y: .12, p: 1 } }
  F.versus = { versus: { x: 0, y: .12 } }
  const GIRO = [-5, 4, -2, 5, -1]
  const LECCIONES = [1, 2, 3, 4, 5].map((n) => `l${n}`)
  const SEP_LECCION = innerHeight < 700 ? 58 : 64 // px entre lecciones (58 en pantallas bajas, para que quepa Don Ramón)
  F.lMazo = Object.fromEntries(LECCIONES.map((id, i) => [id, { x: 0, y: .2, dy: -i * 3, r: GIRO[i], s: .94, z: i }]))
  const LEC_Y = .07
  const leccionesEn = (y, extra = {}) => Object.fromEntries(LECCIONES.map((id, i) => [id, {
    x: 0, y, dy: 35 + (i - 2) * SEP_LECCION, r: 0, s: 1, z: i, ...extra,
  }]))
  F.lAbierto = Object.fromEntries(Object.entries(leccionesEn(LEC_Y)).map(([id, p], i) => [id, { ...p, d: i * .05 }]))
  // Don Ramón (anclado por arriba) y las lecciones, centrados en el hueco entre la bajada y el botón.
  const RAMON_Y = -.07, RAMON_DY = 29 - 2 * SEP_LECCION
  F.lAbierto.ramon = { x: 0, y: RAMON_Y, dy: RAMON_DY, r: 0, s: 1, z: 6 }
  // Al salir de la escena siguen subiendo a la par del scroll, como contenido normal.
  F.lSube = leccionesEn(LEC_Y - .7, { lin: true, o: .3 }) // se van apagando al acercarse a la cabecera
  F.lSube.ramon = { x: 0, y: RAMON_Y - .7, dy: RAMON_DY, lin: true, o: 0 }
  const ABANICO = {
    A: { cara: 'espada-1', x: -.16, y: -.2, r: -14, s: .6, z: 1 },
    H: { cara: 'copa-11', x: 0, y: -.22, r: 0, s: .64, z: 2 },
    D: { cara: 'oro-7', x: .16, y: -.2, r: 14, s: .6, z: 1 },
  }
  F.cmpA = { ...ABANICO, ...leccionesEn(LEC_Y - 1, { lin: true, o: 0 }), ramon: { x: 0, y: RAMON_Y - 1, dy: RAMON_DY, lin: true, o: 0 }, 'op-gratis': { x: 0, y: .02, s: 1.02, hl: 1, z: 5 }, 'op-entrada': { x: 0, y: .215, s: .96, o: .8, z: 4 } }
  F.cmpB = { ...ABANICO, 'op-gratis': { x: 0, y: .02, s: .96, o: .8, z: 4 }, 'op-entrada': { x: 0, y: .215, s: 1.02, hl: 1, z: 5 } }
  F.fin = {}

  // [escena, v desde, v hasta, formación]: la formación se mantiene quieta entre las dos v.
  const GUION = [
    ['heroe', -1, .25, 'heroe'],
    ['mesa', 0, .35, 'mesaA'], ['mesa', .6, 1, 'mesaB'],
    ['basico', 0, .25, 'basA'], ['basico', .45, .65, 'basV1'], ['basico', .8, 1, 'basV2'], ['basico', 1.15, 1.6, 'basV3'],
    ['piezas', -.05, .05, 'mazo'], ['piezas', .25, .45, 'vira'], ['piezas', .7, .95, 'piezas'], ['piezas', 1.3, 1.6, 'escalera'],
    ['reto', -.1, 1.2, 'reto'],
    ['disputas', 0, .15, 'envMano'], ['disputas', .4, .7, 'envSuma'], ['disputas', 1, 1.4, 'flor'],
    ['disputas', 1.75, 1.95, 'privo'], ['disputas', 2.15, 2.4, 'privo2'],
    ['sube', 0, 0, 'subeA'], ['sube', .45, .8, 'subeB'],
    ['partida', 0, .25, 'pReparto'], ['partida', .45, .7, 'pEnvido'], ['partida', .9, 1.15, 'pQuiero'],
    ['partida', 1.35, 1.6, 'pV1'], ['partida', 1.8, 2.05, 'pV2'], ['partida', 2.25, 2.5, 'pTruco'], ['partida', 2.7, 3.2, 'pV3'],
    ['real', -.05, .45, 'real1'], ['real', .75, 1.2, 'real2'],
    ['online', 0, .8, 'online'],
    ['cambia', -.1, 0, 'reloj0'], ['cambia', .3, .35, 'reloj1'], ['cambia', .5, .65, 'reacciones'], ['cambia', .85, 1, 'versus'],
    ['aprende', -.8, -.7, 'lMazo'], ['aprende', -.25, .6, 'lAbierto'], ['aprende', 1.3, 1.3, 'lSube'],
    ['compite', 0, .3, 'cmpA'], ['compite', .5, .8, 'cmpB'], ['compite', 1.4, 99, 'fin'],
  ]

  // Color del fondo: [escena, v, color]. Interpolado; entre dos paradas iguales, quieto.
  const COLORES = [
    ['heroe', 0, '#f45d01'], ['heroe', .25, '#ea5806'],          // Blazeorange-600
    ['mesa', .3, '#b8480c'], ['mesa', .65, '#4a2a1c'],          // nuevo: café
    ['basico', 0, '#3a2218'], ['basico', 1.6, '#34201a'],
    ['piezas', 0, '#1e2a5a'], ['piezas', 1.6, '#1b2650'],        // nuevo: azul noche (dark-blue)
    ['reto', .2, '#2a2b6b'], ['reto', 1, '#2f2c73'],             // nuevo: índigo (entre azul noche y Perano-800)
    ['disputas', 0, '#49448f'], ['disputas', .7, '#49448f'],     // Perano-800
    ['disputas', .95, '#5c4206'], ['disputas', 1.45, '#5c4206'], // nuevo: oro oscuro
    ['disputas', 1.75, '#63171b'], ['disputas', 2.4, '#63171b'], // Error-900
    ['sube', 0, '#991b1b'], ['sube', .8, '#b23a0a'],              // Error-800
    ['partida', 0, '#123a2a'], ['partida', 3.2, '#0f3324'],       // nuevo: verde paño
    ['real', .2, '#4a2414'], ['real', 1.2, '#3e1f12'],           // nuevo: café de la mesa real
    ['online', 0, '#25272e'], ['online', .8, '#25272e'],          // Shark-950
    ['cambia', 0, '#2a2d34'], ['cambia', 1, '#2a2d34'],           // Shark-900
    ['aprende', 0, '#1e2a5a'], ['aprende', .6, '#1e2a5a'],
    ['compite', 0, '#cb4403'], ['compite', .8, '#b83d05'],        // Blazeorange-700
    ['compite', 1.7, '#1b1d22'],                                  // --color-action-black
  ]

  // ── Utilidades ─────────────────────────────────────────────────────────────────────────────
  const $ = (s, el = document) => el.querySelector(s)
  const $$ = (s, el = document) => [...el.querySelectorAll(s)]
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
  const lerp = (a, b, e) => a + (b - a) * e
  const suave = (e) => (e < .5 ? 4 * e * e * e : 1 - Math.pow(-2 * e + 2, 3) / 2)
  const rebote = (e) => 1 + 2.2 * Math.pow(e - 1, 3) + 1.2 * Math.pow(e - 1, 2)
  const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches
  const params = new URLSearchParams(location.search)

  // ── Escenas ────────────────────────────────────────────────────────────────────────────────
  let acumulado = 0
  const escenas = $$('.escena').map((el, orden) => {
    const largo = parseFloat(el.dataset.largo)
    const e = {
      id: el.dataset.escena, el, orden, largo, inicio: acumulado,
      cta: el.dataset.cta || 'gratis',
      capitulo: el.dataset.capitulo || '',
      pasos: $$('.paso', el).map((p) => ({ el: p, v: parseFloat(p.dataset.v) })),
      items: $$('.lista li', el).map((li) => ({ el: li, v: parseFloat(li.dataset.v) })),
      marcas: $$('.marca-cta', el).map((m) => ({ v: parseFloat(m.dataset.v), cta: m.dataset.cta })),
      pasoActivo: -1,
      texto: $('.texto', el), opTexto: '1',
    }
    acumulado += largo
    return e
  })
  const porId = Object.fromEntries(escenas.map((e) => [e.id, e]))
  // Capítulos: las escenas con data-capitulo, numeradas (el pie es el último).
  const CAPITULOS = escenas.filter((e) => e.capitulo)
  const TOTAL_CAP = CAPITULOS.length + 1
  const FIN_ESCENAS = acumulado
  const tiempo = (esc, v) => porId[esc].inicio + v

  // ── Actores ────────────────────────────────────────────────────────────────────────────────
  const escenario = $('#escenario')
  const actores = []
  for (const id of IDS_CARTAS) {
    const el = document.createElement('div')
    el.className = 'actor carta'
    const etiqueta = document.createElement('span')
    etiqueta.className = 'etiqueta'
    el.append(etiqueta)
    escenario.append(el)
    actores.push({ id, el, etiqueta, carta: true })
  }
  for (const el of $$('[data-actor]', escenario)) actores.push({ id: el.dataset.actor, el, plantilla: el.dataset.plantilla })
  for (const a of actores) a.el.classList.add('oculto')

  // Se heredan entre formaciones: x, y, dy (px), r, s, cara, z, lt, p y n.
  const BASE = { x: 0, y: 0, dy: 0, r: 0, s: 1, cara: R, z: 1, lt: '', p: 0, n: 0 }
  for (const a of actores) {
    const kfs = []
    let previo = { ...BASE }
    for (const [esc, v0, v1, nombre] of GUION) {
      const dado = F[nombre][a.id]
      const p = { ...previo, o: 0, g: 0, l: 0, hl: 0, lin: false }
      let explicito = false
      if (dado) {
        Object.assign(p, { o: 1 }, dado)
        explicito = 'x' in dado || 'y' in dado
      }
      const t1 = tiempo(esc, v1)
      const t0 = Math.min(tiempo(esc, v0) + (dado?.d ?? 0), t1)
      kfs.push({ t: t0, p, explicito, nombre }, { t: t1, p, explicito, nombre })
      previo = p
    }
    a.kfs = kfs
    a.cache = {}
  }

  // ── Medidas ────────────────────────────────────────────────────────────────────────────────
  const raiz = document.documentElement
  let COL = 0, VH = 0
  function medir(forzar) {
    const col = Math.min(innerWidth, 430)
    const vh = innerHeight
    // La barra del navegador móvil cambia el alto al hacer scroll: no se re-mide por eso.
    if (!forzar && col === COL && Math.abs(vh - VH) < 120) return
    COL = col; VH = vh
    const cw = Math.min(COL * .27, VH * .2 * .65)
    raiz.style.setProperty('--col', `${COL}px`)
    raiz.style.setProperty('--vh', `${VH}px`)
    raiz.style.setProperty('--cw', `${cw.toFixed(1)}px`)
    raiz.style.setProperty('--ch', `${(cw * 1.538).toFixed(1)}px`)
    for (const e of escenas) e.el.style.height = `${e.largo * VH}px`
    for (const a of actores) { a.cache = {}; a.pintado = null }
  }

  // ── Interpolación de un actor en el tiempo t ───────────────────────────────────────────────
  // Devuelve null si el actor está quieto (o escondido) en un tramo que ya se pintó.
  function estado(actor, t, libre) {
    const k = actor.kfs
    let i = actor.i ?? 0
    while (i > 0 && k[i].t > t) i--
    while (i < k.length - 1 && k[i + 1].t <= t) i++
    actor.i = i
    const A = k[i], B = k[Math.min(i + 1, k.length - 1)]
    const quieto = t <= k[0].t || t >= k[k.length - 1].t || A.p === B.p || (A.p.o === 0 && B.p.o === 0)
    if (quieto) {
      const p = t <= k[0].t ? k[0].p : A.p
      if (!libre && actor.pintado === p) return null
      actor.pintado = p
      return { ...p }
    }
    actor.pintado = null
    // `lin`: el tramo va a la par del scroll (sin aceleración), como contenido normal.
    const e = B.p.lin ? (t - A.t) / (B.t - A.t) : suave((t - A.t) / (B.t - A.t))
    const a = A.p, b = B.p
    const out = {}
    for (const n of ['s', 'g', 'l', 'p', 'n', 'hl', 'o']) out[n] = lerp(a[n], b[n], e)
    out.dy = lerp(a.dy, b.dy, e)

    const aparece = a.o === 0 && b.o > 0
    const desaparece = a.o > 0 && b.o === 0
    if (aparece && !A.explicito) {
      // Entra en su lugar, con un pequeño salto: no viaja desde donde estaba escondido.
      Object.assign(out, { x: b.x, y: b.y + (1 - e) * .035, dy: b.dy, r: b.r })
    } else if (desaparece && !B.explicito) {
      Object.assign(out, { x: a.x, y: a.y - e * .03, dy: a.dy, r: a.r })
    } else {
      out.x = lerp(a.x, b.x, e); out.y = lerp(a.y, b.y, e); out.r = lerp(a.r, b.r, e)
    }
    out.z = e < .5 ? a.z : b.z
    out.lt = aparece ? b.lt : (e < .5 ? a.lt : b.lt)
    out.ry = 0
    if (a.cara !== b.cara && a.o > 0 && b.o > 0) {
      // Se da vuelta: cambia de cara justo cuando queda de canto.
      out.ry = e < .5 ? e * 180 : (e - 1) * 180
      out.cara = e < .5 ? a.cara : b.cara
    } else {
      out.cara = aparece ? b.cara : (e < .5 ? a.cara : b.cara)
    }
    return out
  }

  // ── Bucle ──────────────────────────────────────────────────────────────────────────────────
  let tScroll = 0, tVis = 0, ultimo = performance.now(), corriendo = false
  const inicioIntro = performance.now()
  let introActiva = !reducido && scrollY < 10
  const HEROE = ['E', 'F', 'A', 'D', 'H']

  function pintar(ahora) {
    const dt = Math.min(64, ahora - ultimo)
    ultimo = ahora
    const k = reducido ? 1 : 1 - Math.pow(1 - .2, dt / 16.7)
    tVis += (tScroll - tVis) * k
    if (Math.abs(tScroll - tVis) < .0004 || Math.abs(tScroll - tVis) > 3) tVis = tScroll

    let introPendiente = false
    const enHeroe = tVis < .45
    for (const a of actores) {
      const h = a.carta ? HEROE.indexOf(a.id) : -1
      const st = estado(a, tVis, h >= 0 && enHeroe)
      if (!st) continue
      if (h >= 0 && enHeroe) {
        if (introActiva) {
          const ei = clamp((ahora - inicioIntro - 150 - h * 110) / 850)
          if (ei < 1) introPendiente = true
          const e = rebote(ei)
          st.y += (1 - e) * .75
          st.r += (1 - e) * (h % 2 ? 22 : -22)
          st.o *= clamp(ei * 3)
        }
        if (!reducido) st.y += Math.sin(ahora / 900 + h * 1.3) * .004 * (1 - tVis / .45)
      }
      aplicar(a, st)
    }
    if (!introPendiente) introActiva = false

    pintarFondo(tVis)
    if (depurar) depurar.textContent = `t ${tScroll.toFixed(2)} · vis ${tVis.toFixed(2)}\n${escenaActual?.id} v ${(tScroll - (escenaActual?.inicio ?? 0)).toFixed(2)}`

    const sigue = tVis !== tScroll || introActiva || (!reducido && tVis < .45 && !document.hidden)
    if (sigue) requestAnimationFrame(pintar)
    else corriendo = false
  }
  function despertar() {
    if (corriendo) return
    corriendo = true
    ultimo = performance.now()
    requestAnimationFrame(pintar)
  }

  function aplicar(a, st) {
    const c = a.cache, s = a.el.style
    const o = clamp(st.o)
    const vis = o > .005
    // Con clase, no con style.display: cada actor tiene su propio display (flex, grid…) en el CSS.
    if (c.vis !== vis) { a.el.classList.toggle('oculto', !vis); c.vis = vis }
    if (!vis) return
    const op = o.toFixed(3)
    if (c.o !== op) { s.opacity = op; c.o = op }
    const tr = `translate3d(${(st.x * COL).toFixed(1)}px,${(st.y * VH + st.dy).toFixed(1)}px,0) rotate(${st.r.toFixed(2)}deg)` +
      (st.ry ? ` perspective(900px) rotateY(${st.ry.toFixed(1)}deg)` : '') + ` scale(${st.s.toFixed(3)})`
    if (c.tr !== tr) { s.transform = tr; c.tr = tr }
    if (c.z !== st.z) { s.zIndex = st.z; c.z = st.z }
    if (a.carta) {
      if (c.cara !== st.cara) { s.backgroundPosition = posSprite(st.cara); c.cara = st.cara }
      const g = st.g.toFixed(2)
      if (c.g !== g) { s.setProperty('--g', g); c.g = g }
      const l = st.l.toFixed(2)
      if (c.l !== l) { s.setProperty('--l', l); c.l = l }
      if (st.l > 0) {
        const is = (1 / st.s).toFixed(3)
        if (c.is !== is) { s.setProperty('--is', is); c.is = is }
        if (c.lt !== st.lt) { a.etiqueta.textContent = st.lt; c.lt = st.lt }
      }
    } else {
      const p = st.p.toFixed(3)
      if (c.p !== p) { s.setProperty('--p', p); c.p = p }
      const hl = st.hl.toFixed(2)
      if (c.hl !== hl) { s.setProperty('--hl', hl); c.hl = hl }
      if (a.plantilla) {
        const n = Math.round(st.n)
        if (c.n !== n) { a.el.textContent = a.plantilla.replace('{n}', n); c.n = n }
      }
    }
  }

  // Fondo: dos capas de color sólido. La de arriba solo cambia de opacidad (lo hace la GPU, sin
  // repintar); los colores se cambian únicamente al pasar de un tramo de color al siguiente.
  const [fondoA, fondoB] = [$('#fondo'), $('#fondo-2')]
  const paradas = COLORES.map(([esc, v, col]) => ({ t: tiempo(esc, v), col })).sort((a, b) => a.t - b.t)
  let tramoPrevio = -2, opPrevia = ''
  function pintarFondo(t) {
    let i = -1
    while (i + 1 < paradas.length && paradas[i + 1].t <= t) i++
    const a = paradas[Math.max(0, i)], b = paradas[Math.min(paradas.length - 1, i + 1)]
    if (i !== tramoPrevio) {
      fondoA.style.backgroundColor = a.col
      fondoB.style.backgroundColor = b.col
      tramoPrevio = i
    }
    const e = i < 0 || b === a ? (i < 0 ? 0 : 1) : clamp((t - a.t) / (b.t - a.t))
    const op = e.toFixed(3)
    if (op !== opPrevia) { fondoB.style.opacity = op; opPrevia = op }
  }

  // ── Texto por pasos, CTA y medición (con el scroll real, sin suavizado) ────────────────────
  let escenaActual = null, ctaActual = null
  const vistas = new Set()
  const pie = $('#pie')

  function alScroll() {
    tScroll = scrollY / VH
    for (const e of escenas) {
      const v = tScroll - e.inicio
      if (v < -1.2 || v > e.largo + .2) continue
      let activo = 0
      e.pasos.forEach((p, i) => { if (v >= p.v) activo = i })
      if (activo !== e.pasoActivo) {
        e.pasos.forEach((p, i) => p.el.classList.toggle('activo', i === activo))
        e.pasoActivo = activo
      }
      for (const it of e.items) it.el.classList.toggle('visto', v >= it.v)
      // El texto entra y sale desvaneciéndose: así no pasa por encima de las cartas que se acomodan.
      const op = e.orden === 0 && v < 0 ? 1 : clamp(Math.min((v + .4) / .4, 1 - (v - (e.largo - 1)) / .35))
      const ops = op.toFixed(2)
      if (ops !== e.opTexto) { e.texto.style.opacity = ops; e.opTexto = ops }
    }

    // La escena que ocupa la pantalla: la última cuyo inicio ya pasó (con medio cambio de margen).
    const tCentro = tScroll + .35
    let actual = escenas[0]
    for (const e of escenas) if (e.inicio <= tCentro) actual = e
    const enPie = tScroll > FIN_ESCENAS - .6
    let cta = actual.cta
    for (const m of actual.marcas) if (tScroll - actual.inicio >= m.v) cta = m.cta
    if (enPie) cta = pie.dataset.cta
    ponerCta(cta)

    const idVista = enPie ? 'pie' : actual.id
    if (idVista !== escenaActual?.id) {
      escenaActual = enPie ? { id: 'pie', orden: escenas.length, inicio: FIN_ESCENAS } : actual
      if (!vistas.has(idVista)) {
        vistas.add(idVista)
        medirEvento('Landing_Truco_Seccion_Vista', {
          seccion: idVista, orden: escenaActual.orden, segundos_desde_carga: Math.round(performance.now() / 1000),
        })
      }
    }

    ponerCapitulo(enPie ? null : actual)
    const solido = tScroll > FIN_ESCENAS - .08
    if (solido !== cabeceraSolida) { cabecera.classList.toggle('solida', solido); cabeceraSolida = solido }
    const alto = raiz.scrollHeight - innerHeight
    const avance = alto > 0 ? clamp(scrollY / alto).toFixed(3) : '0'
    if (avance !== avancePrevio) { barra.style.transform = `scaleX(${avance})`; avancePrevio = avance }

    if (scrollY > 20 && !huboScroll) {
      huboScroll = true
      pistaScroll.classList.remove('visible')
    }
    despertar()
  }

  const chipCap = $('#capitulo'), barra = $('#progreso i'), cabecera = $('#cabecera')
  let capPrevio, avancePrevio, cabeceraSolida = false
  function ponerCapitulo(esc) {
    const i = esc ? CAPITULOS.indexOf(esc) : TOTAL_CAP - 1
    if (i === capPrevio) return
    capPrevio = i
    chipCap.innerHTML = i < 0 ? 'Truco venezolano'
      : `<b>${i + 1}/${TOTAL_CAP}</b> ${esc ? esc.capitulo : 'Cómo empiezas'}`
  }

  const boton = $('#boton'), botonTexto = $('.boton-texto'), nota = $('#cta-nota')
  function ponerCta(clave) {
    if (clave === ctaActual) return
    const primera = ctaActual === null
    ctaActual = clave
    const c = CTA[clave]
    boton.dataset.destino = c.destino
    boton.href = DESTINOS[c.destino].url
    if (primera || reducido) { botonTexto.textContent = c.texto; nota.textContent = c.nota; return }
    botonTexto.classList.add('saliendo')
    nota.style.opacity = 0
    setTimeout(() => {
      botonTexto.textContent = c.texto
      nota.textContent = c.nota
      botonTexto.classList.remove('saliendo')
      nota.style.opacity = ''
    }, 180)
  }

  boton.addEventListener('click', (ev) => {
    ev.preventDefault()
    const c = CTA[ctaActual]
    medirEvento('Landing_Truco_CTA_Click', { seccion: escenaActual?.id, cta_texto: c.texto, destino: c.destino })
    avisar(`Prototipo: este botón abriría ${DESTINOS[c.destino].texto}.`)
  })

  // ── «Haz scroll para continuar» a los 3 s sin scroll ───────────────────────────────────────
  const pistaScroll = $('#pista-scroll')
  let huboScroll = scrollY > 20
  setTimeout(() => {
    if (huboScroll) return
    pistaScroll.classList.add('visible')
    medirEvento('Landing_Truco_Pista_Scroll_Vista', {})
  }, 3000)

  // ── Medición (en la app: Amplitude, ver README) ────────────────────────────────────────────
  const depurar = params.has('depurar') ? $('#depurar') : null
  if (depurar) depurar.hidden = false
  function medirEvento(evento, props) {
    const registro = { evento, ...props }
    ;(window.eventosLanding ||= []).push(registro)
    console.info('[medición]', evento, props)
  }

  const avisoEl = $('#aviso')
  let avisoTimer
  function avisar(texto) {
    avisoEl.textContent = texto
    avisoEl.classList.add('visible')
    clearTimeout(avisoTimer)
    avisoTimer = setTimeout(() => avisoEl.classList.remove('visible'), 2600)
  }

  // ── Reto: ¿cuál carta gana? ───────────────────────────────────────────────────────────────
  const reto = $('#reto'), retoRes = $('#reto-resultado')
  for (const b of $$('.reto-carta', reto)) $('i', b).style.backgroundPosition = posSprite(b.dataset.cara)
  for (const i of $$('.reto-vira i', reto)) i.style.backgroundPosition = posSprite(i.dataset.cara)
  for (const b of $$('.reto-carta', reto)) b.addEventListener('click', () => {
    if (reto.classList.contains('respondido')) return
    const acierto = b.hasAttribute('data-ok')
    reto.classList.add('respondido')
    for (const x of $$('.reto-carta', reto)) x.classList.toggle('correcta', x.hasAttribute('data-ok'))
    if (!acierto) b.classList.add('fallo')
    retoRes.innerHTML = acierto
      ? '<b>¡Eso!</b> Con vira de copas, el caballo de copas es el Perico: la carta más fuerte del juego.'
      : '<b>Casi.</b> El as de espadas es muy fuerte, pero con vira de copas el caballo de copas es el Perico, y le gana a todas.'
    retoRes.classList.add('visible')
    medirEvento('Landing_Truco_Reto_Respuesta', { eleccion: b.dataset.nombre, acierto })
  })

  // ── FAQ: abre y cierra con transición ──────────────────────────────────────────────────────
  const FACIL = 'cubic-bezier(.22, 1, .36, 1)'
  for (const d of $$('#pie details')) {
    const respuesta = $('.respuesta', d)
    $('summary', d).addEventListener('click', (ev) => {
      ev.preventDefault()
      if (d.dataset.animando) return
      if (reducido) { d.open = !d.open; d.classList.toggle('abierto', d.open); return }
      d.dataset.animando = '1'
      if (d.open) {
        d.classList.remove('abierto')
        const h = respuesta.offsetHeight
        const an = respuesta.animate([{ height: `${h}px`, opacity: 1 }, { height: '0px', opacity: 0 }], { duration: 280, easing: FACIL, fill: 'forwards' })
        an.onfinish = () => { d.open = false; an.cancel(); delete d.dataset.animando }
      } else {
        d.open = true
        d.classList.add('abierto')
        const h = respuesta.offsetHeight
        const an = respuesta.animate([{ height: '0px', opacity: 0 }, { height: `${h}px`, opacity: 1 }], { duration: 360, easing: FACIL })
        an.onfinish = () => { delete d.dataset.animando }
      }
    })
  }

  // ── Arranque ───────────────────────────────────────────────────────────────────────────────
  for (const el of $$('.precio')) el.textContent = PRECIO
  $('.jugando').textContent = JUGANDO
  medir(true)
  const utm = Object.fromEntries([...params].filter(([k]) => k.startsWith('utm_')))
  medirEvento('Landing_Truco_Vista', { juego: 'truco', ...utm })
  addEventListener('scroll', alScroll, { passive: true })
  addEventListener('resize', () => { medir(false); alScroll() })
  document.addEventListener('visibilitychange', () => { if (!document.hidden) despertar() })
  alScroll()
  tVis = tScroll
  despertar()
})()
