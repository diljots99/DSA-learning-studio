/**
 * Moving progress saved without an account from dsa.diljotsingh.com to
 * diljotsingh.com/dsa. Browser storage belongs to an origin, so it doesn't
 * follow the redirect: the old host keeps one page, /dsa/carry/, which the new
 * site frames once (components/CarryOver) and which posts the old storage
 * back to the new origin only.
 */

/** Browser storage keys copied across (progress, the old static site's ticks, the cookie and guide choices). */
export const CARRY_KEYS = ["dsa-studio-progress-v1", "dsa-studio-solved", "dsa-studio-cookie-choice", "dsa-studio-guide-seen"];

/** Origin of diljotsingh.com, the only page allowed to frame /carry/ and receive its message. */
export const NEW_ORIGIN = process.env.DSA_NEW_ORIGIN || process.env.NEXT_PUBLIC_DSA_NEW_ORIGIN || "https://www.diljotsingh.com";

/** The old host's carry page (http://dsa.localhost:3100/dsa/carry/ when testing locally). */
export const CARRY_URL = process.env.NEXT_PUBLIC_DSA_CARRY_URL || "https://dsa.diljotsingh.com/dsa/carry/";
