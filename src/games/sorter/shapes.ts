/* Shape Sorter shapes and colours (brief 4.2, 7.4, 8.3, 9.4). Plain data, so it runs in node.
   The board's five shapes plus rectangle, diamond and pentagon, each with a name, a fact and a badge. */
import type { BrickColor } from '../../shared/ui/palette';

export const SHAPES = ['circle', 'square', 'triangle', 'star', 'hexagon', 'rectangle', 'diamond', 'pentagon'] as const;
export type ShapeId = (typeof SHAPES)[number];

/**
 * Shapes that look alike share a family (4.2). Levels 1 to 8 take at most one shape per family; Level 9
 * takes two from the square family plus pentagon and hexagon.
 */
export const FAMILIES: readonly (readonly ShapeId[])[] = [
  ['square', 'rectangle', 'diamond'],
  ['pentagon', 'hexagon'],
  ['circle'],
  ['triangle'],
  ['star'],
];

export const SQUARE_FAMILY: readonly ShapeId[] = FAMILIES[0];

export function familyOf(shape: ShapeId): number {
  return FAMILIES.findIndex((f) => f.includes(shape));
}

/** How each shape is cut out, as 7.4 and the board write it. A shape sets either a radius or a clip-path. */
export const SHAPE_STYLE: Readonly<Record<ShapeId, { borderRadius?: string; clipPath?: string }>> = {
  circle: { borderRadius: '50%' },
  square: { borderRadius: '6px' },
  triangle: { clipPath: 'polygon(50% 4%, 98% 94%, 2% 94%)' },
  star: { clipPath: 'polygon(50% 0, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%)' },
  hexagon: { clipPath: 'polygon(25% 3%, 75% 3%, 100% 50%, 75% 97%, 25% 97%, 0 50%)' },
  rectangle: { clipPath: 'inset(22% 0 round 6px)' },
  diamond: { clipPath: 'polygon(50% 0, 90% 50%, 50% 100%, 10% 50%)' },
  pentagon: { clipPath: 'polygon(50% 2%, 98% 38%, 80% 96%, 20% 96%, 2% 38%)' },
};

/** A shape's name as it is said and written inside a sentence (lower case). */
export const SHAPE_NAME: Readonly<Record<ShapeId, string>> = {
  circle: 'circle',
  square: 'square',
  triangle: 'triangle',
  star: 'star',
  hexagon: 'hexagon',
  rectangle: 'rectangle',
  diamond: 'diamond',
  pentagon: 'pentagon',
};

/** The fact bar line once a shape of this kind has been placed (8.3). */
export const SHAPE_FACT: Readonly<Record<ShapeId, string>> = {
  circle: 'A circle is round. It has no corners.',
  square: 'A square has 4 sides, all the same length.',
  triangle: 'A triangle has 3 sides and 3 corners.',
  star: 'A star has 5 points.',
  hexagon: 'A hexagon has 6 sides, like a honeycomb cell.',
  rectangle: 'A rectangle has 4 sides. Two are long, two are short.',
  diamond: 'A diamond has 4 sides of the same length.',
  pentagon: 'A pentagon has 5 sides and 5 corners.',
};

/**
 * The fact bar badge: `text` is what the badge shows (the star's 5 counts points), `name` is its
 * accessible name (8.3, 9.2). Before the first placement the badge shows "?", hidden from assistive tech.
 */
export const SHAPE_BADGE: Readonly<Record<ShapeId, { text: string; name: string }>> = {
  circle: { text: '0', name: 'no corners' },
  square: { text: '4', name: '4 sides' },
  triangle: { text: '3', name: '3 sides' },
  star: { text: '5', name: '5 points' },
  hexagon: { text: '6', name: '6 sides' },
  rectangle: { text: '4', name: '4 sides' },
  diamond: { text: '4', name: '4 sides' },
  pentagon: { text: '5', name: '5 sides' },
};

/** The board's six colours, through the `--brick-*` tokens (7.4). Shape levels use yellow only. */
export const SORTER_COLORS = ['yellow', 'red', 'blue', 'green', 'pink', 'purple'] as const satisfies readonly BrickColor[];
export type SorterColor = (typeof SORTER_COLORS)[number];

/** The only colour on the shape levels (1 to 3). */
export const SHAPE_LEVEL_COLOR: SorterColor = 'yellow';

/* The colours that must not meet in one puzzle (9.4) are the kit's list, src/games/kit/colorPairs.ts. */

/**
 * Each shape's outline as SVG geometry in a 0 to 100 box (critique P1 item 1): an empty hole draws it twice,
 * filled with the recess shade and stroked with the rim. The points are the ones in SHAPE_STYLE, so a landed
 * piece covers its hole exactly. rx 8.6 is 6px at the 70px hole shape, as the square's 6px radius.
 */
export type ShapeGeometry =
  | { kind: 'circle'; cx: number; cy: number; r: number }
  | { kind: 'rect'; x: number; y: number; width: number; height: number; rx: number }
  | { kind: 'polygon'; points: string };

export const SHAPE_SVG: Readonly<Record<ShapeId, ShapeGeometry>> = {
  circle: { kind: 'circle', cx: 50, cy: 50, r: 50 },
  square: { kind: 'rect', x: 0, y: 0, width: 100, height: 100, rx: 8.6 },
  rectangle: { kind: 'rect', x: 0, y: 22, width: 100, height: 56, rx: 8.6 },
  triangle: { kind: 'polygon', points: '50,4 98,94 2,94' },
  star: { kind: 'polygon', points: '50,0 61,35 98,35 68,57 79,91 50,70 21,91 32,57 2,35 39,35' },
  hexagon: { kind: 'polygon', points: '25,3 75,3 100,50 75,97 25,97 0,50' },
  diamond: { kind: 'polygon', points: '50,0 90,50 50,100 10,50' },
  pentagon: { kind: 'polygon', points: '50,2 98,38 80,96 20,96 2,38' },
};

/**
 * An empty hole's rim colour: the colour's light shade, the brick's own lit top edge. It is 3:1 or more against
 * both the recess and the holes panel for all six colours, where the base shades are not (critique P1 item 1).
 */
export const rimColor = (color: SorterColor): string => `var(--brick-${color}-light)`;
