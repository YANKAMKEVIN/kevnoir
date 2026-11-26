import type { ItemIcon, LocationId, PersonId } from '../core/types';

const BASE = import.meta.env.BASE_URL + 'assets/';

export const portrait = (id: PersonId, size: 256 | 512 = 512): string => `${BASE}portraits/${id}-${size}.webp`;
export const scene = (id: LocationId, size: 960 | 1920 = 1920): string => `${BASE}lieux/${id}-${size}.webp`;
export const sceneSrcSet = (id: LocationId): string => `${scene(id, 960)} 960w, ${scene(id, 1920)} 1920w`;
export const item = (icon: ItemIcon): string => `${BASE}objets/${icon}.webp`;
export const art = (name: 'titre' | 'bureau' | 'liege', size: 960 | 1920 = 1920): string => `${BASE}ui/${name}-${size}.webp`;
export const artSrcSet = (name: 'titre' | 'bureau' | 'liege'): string => `${art(name, 960)} 960w, ${art(name, 1920)} 1920w`;
