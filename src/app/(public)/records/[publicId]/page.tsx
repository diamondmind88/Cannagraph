import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";

import { Badge } from "@/components/ui/badge";
import { entityHref, entityTypeLabel } from "@/lib/entity-navigation";
import { getPublishedEntityByPublicId } from "@/lib/public-data";

export const dynamic = "force-dynamic";

type PageProps = { params: Promise<{ publicId: string }> };
const loadRecord = cache(getPublishedEntityByPublicId);

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const entity = await loadRecord((await params).publicId);
  return { title: entity ? `${entity.canonicalName} — Cannagraph` : "Record not found — Cannagraph" };
}

export default async function RecordPage({ params }: PageProps) {
  const { publicId } = await params;
  const entity = await loadRecord(publicId);
  if (!entity) notFound();

  const href = entityHref(entity);
  if (href !== `/records/${publicId}`) redirect(href);

  return (
    <article className="mx-auto min-h-[70vh] max-w-[90rem] px-5 py-12 sm:px-8 sm:py-16 lg:px-12">
      <Badge>{entityTypeLabel(entity.entityType)}</Badge>
      <h1 className="mt-6 break-words text-5xl font-semibold tracking-tight sm:text-7xl">
        {entity.canonicalName}
      </h1>
      <p className="mt-6 max-w-3xl text-lg leading-8 text-[var(--muted)]">
        {entity.description ?? "This record has no published summary yet."}
      </p>
      <dl className="mt-10 border-t border-[var(--line)] pt-5">
        <dt className="text-sm text-[var(--muted)]">Permanent record ID</dt>
        <dd className="mt-1 font-mono">{entity.publicId}</dd>
      </dl>
    </article>
  );
}
