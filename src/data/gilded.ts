/** How many times as much a gilded piece pays if it breaks before it has touched the floor. */
export const GILDED = { pays: 5 } as const;
/** Amber, lime and straw, next to which gold is hard to tell. A piece of another colour is gilded first. */
export const LIKE_GOLD: readonly number[] = [1, 7, 9];
