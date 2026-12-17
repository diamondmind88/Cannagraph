import { describe, expect, it } from "vitest";

import { entityHref } from "./entity-navigation";
import type { PublicEntity } from "./public-data";

const record: PublicEntity = {
  canonicalName: "Archive specimen",
  description: null,
  entityType: "cut",
  id: "a0000000-0000-4000-8000-000000000001",
  publicId: "CNG-CUT-00000001",
  publishedAt: null,
  slug: "archive-specimen",
};

describe("public record navigation", () => {
  it.each([
    ["cultivar", "CUL", "/cultivars/archive-specimen"],
    ["breeder", "BRE", "/breeders/archive-specimen"],
    ["cut", "CUT", "/records/CNG-CUT-00000001"],
    ["phenotype", "PHE", "/records/CNG-PHE-00000001"],
    ["traditional_population", "POP", "/records/CNG-POP-00000001"],
    ["organization", "ORG", "/records/CNG-ORG-00000001"],
  ])("opens the matching %s record", (entityType, prefix, expected) => {
    const publicId = `CNG-${prefix}-00000001`;
    expect(entityHref({ ...record, entityType, publicId })).toBe(expected);
    expect(entityHref({ ...record, entityType, publicId, slug: null })).toBe(`/records/${publicId}`);
  });
});
