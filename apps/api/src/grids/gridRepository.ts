import type { Database, Prisma } from '@izeetok/database';

export interface GridInput {
  name?: string | null;
  numbers: number[];
  stars: number[];
  isFavorite?: boolean;
  isPlayed?: boolean;
}
export interface SavedGridDto {
  id: string;
  name: string | null;
  numbers: number[];
  stars: number[];
  isFavorite: boolean;
  isPlayed: boolean;
  createdAt: string;
  updatedAt: string;
}
export interface GridPage { limit: number; offset: number }
export interface GridRepository {
  find(userId: string, input: Pick<GridInput, 'numbers' | 'stars'>): Promise<SavedGridDto | null>;
  delete(userId: string, id: string): Promise<boolean>;
  list(userId: string, page: GridPage): Promise<SavedGridDto[]>;
  create(userId: string, input: GridInput): Promise<SavedGridDto>;
  update(userId: string, id: string, input: Partial<GridInput>): Promise<SavedGridDto | null>;
}
const select = {
  id: true, name: true, numbers: true, stars: true, isFavorite: true, isPlayed: true, createdAt: true, updatedAt: true,
} as const;
type Row = Prisma.SavedGridGetPayload<{ select: typeof select }>;
const toDto = (row: Row): SavedGridDto => ({ ...row, createdAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString() });
const data = (input: Partial<GridInput>) => ({
  ...(input.name !== undefined ? { name: input.name?.trim() || null } : {}),
  ...(input.numbers !== undefined ? { numbers: [...input.numbers].sort((a, b) => a - b) } : {}),
  ...(input.stars !== undefined ? { stars: [...input.stars].sort((a, b) => a - b) } : {}),
  ...(input.isFavorite !== undefined ? { isFavorite: input.isFavorite } : {}),
  ...(input.isPlayed !== undefined ? { isPlayed: input.isPlayed } : {}),
});
export const createGridRepository = (database: Pick<Database, 'savedGrid'>): GridRepository => ({
  async find(userId, input) {
    const row = await database.savedGrid.findFirst({
      where: { userId, numbers: { equals: [...input.numbers].sort((a, b) => a - b) }, stars: { equals: [...input.stars].sort((a, b) => a - b) } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], select,
    });
    return row ? toDto(row) : null;
  },
  async delete(userId, id) {
    const result = await database.savedGrid.deleteMany({ where: { id, userId } });
    return result.count === 1;
  },
  async list(userId, { limit, offset }) {
    const rows = await database.savedGrid.findMany({ where: { userId }, select, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: limit, skip: offset });
    return rows.map(toDto);
  },
  async create(userId, input) {
    return toDto(await database.savedGrid.create({
      data: { ...data(input), userId, numbers: [...input.numbers].sort((a, b) => a - b), stars: [...input.stars].sort((a, b) => a - b) }, select,
    }));
  },
  async update(userId, id, input) {
    try {
      // The ownership predicate is part of the write, including for administrators.
      return toDto(await database.savedGrid.update({ where: { id, userId }, data: data(input), select }));
    } catch (error) {
      if (error instanceof Error && 'code' in error && error.code === 'P2025') return null;
      throw error;
    }
  },
});
