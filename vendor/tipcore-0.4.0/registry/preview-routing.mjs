/** TIPCore 0.1.3 — explicit preview-only TIPDaily routing during the TIPmas freeze.
 * Canonical registry is immutable; only the exact GitHub Pages host receives a
 * preview projection. Other destinations and production status are unchanged.
 * Remove/replace this policy only after a separately approved production release.
 */
export const PREVIEW_HOST = "gavinolearygh.github.io";
export function registryForHost(registry, hostname = globalThis.location?.hostname) {
  if (hostname !== PREVIEW_HOST) return registry;
  const daily = registry.products.find(product => product.id === "tipdaily");
  if (!daily?.previewUrl) throw new Error("TIPDaily preview is missing from the Master Product Registry");
  return {
    ...registry,
    products: registry.products.map(product => product.id === "tipdaily"
      ? { ...product, status: "playable-preview", productionUrl: null }
      : product)
  };
}
