/** A number setting from the environment; anything missing, negative or not a number means the fallback. */
export const envNumber = (name: string, fallback: number): number => {
  const raw = process.env[name]?.trim();
  const value = Number(raw);
  return raw && Number.isFinite(value) && value >= 0 ? value : fallback;
};
