const FEET_PER_METRE = 3.28084;

/** Altitudes are stored in metres and shown in feet. */
export const toFeet = (metres: number | null) => (metres !== null ? Math.round(metres * FEET_PER_METRE) : null);
