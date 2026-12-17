/**
 * 条目配图上的手账胶带。
 * 数量和贴法由期号、条目顺序、标题决定，同一条每次打开都一样。
 * 每条边最多一条，总数是 1 到 4。
 */

export const TAPE_SIDES = ["top", "right", "bottom", "left"] as const;

export type TapeSide = (typeof TAPE_SIDES)[number];

export const TAPE_COLORS = ["butter", "rose", "sage", "lilac", "peach"] as const;

export type TapeColor = (typeof TAPE_COLORS)[number];

export type EntryTape = {
  side: TapeSide;
  color: TapeColor;
  /** 胶带中心在这条边上的位置，22–78，避开四角。 */
  shift: number;
  /** 相对纸边的轻微倾斜，单位度。 */
  rotate: number;
  /** 沿纸边的长度，单位像素。 */
  length: number;
};

function hashSeed(seed: string): number {
  let hash = 2166136261;
  for (let index = 0; index < seed.length; index += 1) {
    hash ^= seed.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function nextUnit(state: { value: number }): number {
  state.value = (state.value + 0x6d2b79f5) | 0;
  let mixed = Math.imul(state.value ^ (state.value >>> 15), 1 | state.value);
  mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
  return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
}

function shuffle<T>(items: readonly T[], state: { value: number }): T[] {
  const order = [...items];
  for (let index = order.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(nextUnit(state) * (index + 1));
    const current = order[index];
    const swap = order[swapIndex];
    if (current === undefined || swap === undefined) continue;
    order[index] = swap;
    order[swapIndex] = current;
  }
  return order;
}

const TAPE_SALT = "washi-5";

export function entryTapeSeed(issueNumber: number, index: number, title: string): string {
  return `${TAPE_SALT}:${issueNumber}:${index}:${title}`;
}

export function tapesForEntry(issueNumber: number, index: number, title: string): EntryTape[] {
  const state = { value: hashSeed(entryTapeSeed(issueNumber, index, title)) };
  const count = 1 + Math.floor(nextUnit(state) * TAPE_SIDES.length);
  const sides = shuffle(TAPE_SIDES, state).slice(0, count);
  const colors = shuffle(TAPE_COLORS, state);

  return sides.flatMap((side, tapeIndex) => {
    const color = colors[tapeIndex];
    if (color === undefined) return [];
    return [
      {
        side,
        color,
        shift: 28 + Math.floor(nextUnit(state) * 45),
        rotate: -8 + Math.floor(nextUnit(state) * 17),
        length: 76 + Math.floor(nextUnit(state) * 32),
      },
    ];
  });
}
