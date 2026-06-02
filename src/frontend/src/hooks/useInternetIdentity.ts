/**
 * useInternetIdentity shim — re-exports from @caffeineai/core-infrastructure.
 *
 * All screens in this project import useInternetIdentity from this local path.
 * This shim forwards to the library so no other file needs to change.
 */
export {
  useInternetIdentity,
  InternetIdentityProvider,
} from "@caffeineai/core-infrastructure";
