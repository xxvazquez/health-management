"use client";

import { createElement, useEffect, useState } from "react";
import { Drawing } from "../parts/Drawing";
import { Letters } from "../parts/Letters";

/** The shapes of a picture, as Lucide keeps them, on a square of 24. */
export type IconNode = [string, Record<string, string | number>, IconNode?][];

/** A task keeps the name of its Lucide picture after this. */
const PREFIX = "lucide:";
const known = new Map<string, Promise<IconNode | null>>();

/** One picture, the same for the screen and for paper. Null when there is none of that name. */
export function loadPicture(key: string): Promise<IconNode | null> {
  const loading =
    known.get(key) ??
    (async () => {
      if (!key.startsWith(PREFIX)) return null;
      const { default: all } = await import("lucide-react/dynamicIconImports");
      const load = (all as unknown as Record<string, () => Promise<{ __iconData?: { node: IconNode } }>>)[key.slice(PREFIX.length)];
      return (load && (await load()).__iconData?.node) ?? null;
    })();
  known.set(key, loading);
  loading.catch(() => known.delete(key));
  return loading;
}

const draw = (node: IconNode): React.ReactNode[] => node.map(([tag, { key, ...shape }, inside], i) => createElement(tag, { key: key ?? i, ...shape }, inside && draw(inside)));

/** The picture of a task, or the first letters of one without. */
export function Picture({ icon, name, size }: { icon: string | null; name: string; size?: number }) {
  const [loaded, setLoaded] = useState<{ icon: string; node: IconNode | null } | null>(null);
  useEffect(() => {
    if (!icon) return;
    let left = false;
    loadPicture(icon).then(
      (node) => !left && setLoaded({ icon, node }),
      () => undefined,
    );
    return () => void (left = true);
  }, [icon]);
  const node = loaded?.icon === icon ? loaded?.node : undefined;
  if (icon && node) return <Drawing size={size} side={24}>{draw(node)}</Drawing>;
  return <Letters name={name} />;
}

/** The pictures offered for a task. Any other that a task has already stays. */
export const PICTURES = ["utensils", "cooking-pot", "refrigerator", "coffee", "shopping-cart", "trash-2", "recycle", "washing-machine", "shirt", "bed-double", "sofa", "lamp", "bath", "toilet", "shower-head", "droplets", "spray-can", "brush-cleaning", "wind", "sprout", "flower-2", "paw-print", "dog", "cat", "car", "wrench", "mail", "wallet", "baby", "house"].map((name) => PREFIX + name);
