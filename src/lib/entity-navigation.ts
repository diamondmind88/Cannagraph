import type { PublicEntity } from "@/lib/public-data";

const labels: Record<string, string> = {
  breeder: "Breeder",
  cultivar: "Cultivar",
  cut: "Clone-only cut",
  organization: "Organization",
  phenotype: "Phenotype",
  traditional_population: "Traditional population",
};

export function entityTypeLabel(entityType: string) {
  return labels[entityType] ?? entityType;
}

export function entityHref(entity: PublicEntity) {
  if (entity.entityType === "cultivar" && entity.slug) return `/cultivars/${entity.slug}`;
  if (entity.entityType === "breeder" && entity.slug) return `/breeders/${entity.slug}`;
  return `/records/${encodeURIComponent(entity.publicId)}`;
}
