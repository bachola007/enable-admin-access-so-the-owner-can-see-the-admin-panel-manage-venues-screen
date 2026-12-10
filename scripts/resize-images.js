#!/usr/bin/env node
/**
 * Image resize script.
 *
 * The generated assets in src/frontend/public/assets/generated/ (with .dim_
 * prefixed filenames) are already produced. This script is a no-op so the
 * canister.yaml build step (`node ../../scripts/resize-images.js`) succeeds
 * without reprocessing images that are already in place.
 */
console.log("resize-images.js: generated assets already in place, nothing to do.");
