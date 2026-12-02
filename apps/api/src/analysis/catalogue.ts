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
