/** True when two payloads serialise the same. Only for values built by the same function, so key order matches. */
export const sameJson = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
