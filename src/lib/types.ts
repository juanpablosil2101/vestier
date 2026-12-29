export type Cat = 'top' | 'capa' | 'pantalon' | 'falda' | 'vestido' | 'calzado' | 'gorra' | 'gafas' | 'bolso' | 'cinturon' | 'reloj' | 'collar' | 'bufanda'
export const CATS: { id: Cat; label: string; plural: string }[] = [
  { id: 'top', label: 'Parte de arriba', plural: 'Partes de arriba' },
  { id: 'capa', label: 'Capa o chaqueta', plural: 'Capas' },
  { id: 'pantalon', label: 'Pantalón o short', plural: 'Pantalones' },
  { id: 'falda', label: 'Falda', plural: 'Faldas' },
  { id: 'vestido', label: 'Vestido o enterizo', plural: 'Vestidos' },
  { id: 'calzado', label: 'Calzado', plural: 'Calzado' },
  { id: 'gorra', label: 'Gorra o sombrero', plural: 'Gorras' },
  { id: 'gafas', label: 'Gafas', plural: 'Gafas' },
  { id: 'bolso', label: 'Bolso', plural: 'Bolsos' },
  { id: 'cinturon', label: 'Cinturón', plural: 'Cinturones' },
  { id: 'reloj', label: 'Reloj o pulsera', plural: 'Relojes' },
  { id: 'collar', label: 'Collar', plural: 'Collares' },
  { id: 'bufanda', label: 'Bufanda', plural: 'Bufandas' },
]
export const catLabel = (c: Cat) => CATS.find(x => x.id === c)?.label ?? c
/** Orden de dibujo, de atrás hacia adelante. */
export const LAYER: Record<Cat, number> = { calzado: 1, pantalon: 2, falda: 2, vestido: 3, top: 4, cinturon: 5, capa: 6, collar: 7, bufanda: 8, reloj: 9, gafas: 10, gorra: 11, bolso: 12 }

export interface Color { hex: string; name: string; p: number }
export interface Item {
  id: string; name: string; cat: Cat; colors: Color[]
  formal: number      // 1 deportivo … 5 gala
  warmth: number      // 0 fresco … 3 abrigado
  pattern: boolean
  owned: boolean      // false = la estás pensando comprar
  widthCm?: number    // ancho real de la prenda extendida
  tucked?: boolean
  demo?: boolean; url?: string
  worn?: number       // última vez que se usó
  driveId?: string; updatedAt: number; dirty?: boolean
}
export type P2 = [number, number]
export interface Pose { pts: { x: number; y: number; v: number }[] } // 33 puntos normalizados (MediaPipe)
export interface Photo { id: string; name: string; w: number; h: number; pose: Pose; demo?: boolean; url?: string; maskUrl?: string; face?: FaceInfo; avatar?: 'silueta' | 'ia'; newBlob?: boolean; driveId?: string; updatedAt: number; dirty?: boolean }
export interface Adj { dx: number; dy: number; s: number; sy: number; r: number }
export const ADJ0: Adj = { dx: 0, dy: 0, s: 1, sy: 1, r: 0 }
export interface Look { id: string; name: string; items: string[]; photoId?: string; occasion?: string; driveId?: string; updatedAt: number; dirty?: boolean; render?: boolean }
export type Under = 'calido' | 'neutro' | 'frio'
export interface Tone { hex: string; L: number; a: number; b: number; ita: number; group: string; monk: number; under: Under; hair?: string; contrast: 'bajo' | 'medio' | 'alto'; manual?: boolean }
export interface Profile { tone?: Tone; heightCm?: number; avoid: string[]; metal?: 'dorado' | 'plateado' | 'ambos'; fit?: 'ajustado' | 'regular' | 'amplio'; at?: Record<string, number>; updatedAt: number }

/** Lectura del rostro que viaja con la foto (también en Drive). Coordenadas de 0 a 1. */
export interface FaceInfo {
  v: 1; imagen: { ancho: number; alto: number }; marco: { x: number; y: number; ancho: number; alto: number }
  puntos: { ojos: [P2, P2]; nariz: P2; boca: P2; orejas: [P2, P2] }; giro: number
  piel: Tone & { tono: string }; pelo: { hex?: string; largo: string }; calidad: { puntaje: number; confianza: number; avisos: string[] }
  relleno?: number; silueta: 'a' | 'b'; contextura: number; ia?: { rostro: string; pelo: string; barba: string; gafas: string }
}
