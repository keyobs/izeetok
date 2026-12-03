import type { Prisma } from '@izeetok/database';
import type { Grid } from '@izeetok/analysis/grid/Grid';
import { parseGrid } from '@izeetok/analysis/grid/Grid';
import { gridKey } from '@izeetok/analysis/grid/gridKey';
import { buildGeometryDescriptor } from '@izeetok/analysis/geometry/GeometryDescriptor';
import { FEATURE_VERSION } from '@izeetok/analysis/grid/GridEvaluation';
import { descriptorSchema, jsonObjectSchema } from '@izeetok/analysis/contracts';

export const ensureCatalogueGrid = async (tx: Prisma.TransactionClient, input: Grid) => {
  const grid = parseGrid(input);
  const key = gridKey(grid)!;
  const existing = await tx.grid.findUnique({ where: { key } });
  if (existing?.featureVersion === FEATURE_VERSION) return descriptorSchema.parse(existing.descriptor);
  const descriptor = buildGeometryDescriptor(grid);
  await tx.grid.upsert({
    where: { key },
    create: { key, ...grid, descriptor: jsonObjectSchema.parse(descriptor), featureVersion: FEATURE_VERSION },
    update: { descriptor: jsonObjectSchema.parse(descriptor), featureVersion: FEATURE_VERSION },
  });
  return descriptor;
};

export const ensureCatalogueGrids = async (tx: Prisma.TransactionClient, inputs: Grid[]) => {
  const grids = new Map(inputs.map((input) => {
    const grid = parseGrid(input);
    return [gridKey(grid)!, grid] as const;
  }));
  const existing = await tx.grid.findMany({
    where: { key: { in: [...grids.keys()] } },
    select: { key: true, featureVersion: true, descriptor: true },
  });
  const cached = new Map(existing.map((row) => [row.key, row]));
  const additions = [];
  for (const [key, grid] of grids) {
    const row = cached.get(key);
    if (row?.featureVersion === FEATURE_VERSION) {
      descriptorSchema.parse(row.descriptor);
      continue;
    }
    const descriptor = jsonObjectSchema.parse(buildGeometryDescriptor(grid));
    if (row) {
      await tx.grid.update({ where: { key }, data: { descriptor, featureVersion: FEATURE_VERSION } });
    } else {
      additions.push({ key, ...grid, descriptor, featureVersion: FEATURE_VERSION });
    }
  }
  // Concurrent evaluations may insert a missing grid after the initial read.
  if (additions.length) await tx.grid.createMany({ data: additions, skipDuplicates: true });
};
