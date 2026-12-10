import env from "../../env.json";

/**
 * canisterId — robust backend canister ID + host resolution.
 *
 * The committed `src/frontend/env.json` is regenerated at deploy time by
 * `canister.yaml` from the `$BACKEND_CANISTER_ID` shell var. When the build
 * runs without that var set (or the placeholder file is committed from a
 * non-build context), the JSON contains the literal string `"undefined"` for
 * `backend_canister_id`, `backend_host`, `project_id`, and
 * `ii_derivation_origin`.
 *
 * The literal string `"undefined"` is NOT a valid canister principal, and
 * because it is a real JS string (not the `undefined` value), the common
 * `value ?? ""` fallback does NOT trigger. `createActor("undefined", ...)`
 * then throws inside `Actor.createActor`, which surfaces as a generic
 * "Unable to connect" error with no diagnosable detail.
 *
 * These helpers treat `null`, `undefined`, `""`, and the literal string
 * `"undefined"` as INVALID and fall back to the production backend canister
 * ID and host so the backend actor is always created and admin calls reach
 * the canister, rather than relying on the stale env.json placeholder.
 */

/** Production backend canister ID — used when env.json is invalid/stale. */
export const PRODUCTION_BACKEND_CANISTER_ID = "ymazt-zaaaa-aaaag-auolq-cai";

/** Production backend host — used when env.json is invalid/stale. */
export const PRODUCTION_BACKEND_HOST = "https://icp0.io";

/** Values that are not a usable canister ID / host. */
function isInvalidValue(value: unknown): boolean {
  if (value == null) return true; // null or undefined
  if (typeof value !== "string") return true;
  if (value === "") return true;
  if (value === "undefined") return true;
  return false;
}

/**
 * Returns the backend canister ID from `env.json`, or the production canister
 * ID when it is missing or the invalid `"undefined"` placeholder.
 */
export function getBackendCanisterId(): string {
  const raw = (env as { backend_canister_id?: unknown }).backend_canister_id;
  if (isInvalidValue(raw)) return PRODUCTION_BACKEND_CANISTER_ID;
  return raw as string;
}

/**
 * Returns the backend host from `env.json`, or the production host when it is
 * missing or the invalid `"undefined"` placeholder.
 */
export function getBackendHost(): string {
  const raw = (env as { backend_host?: unknown }).backend_host;
  if (isInvalidValue(raw)) return PRODUCTION_BACKEND_HOST;
  return raw as string;
}
