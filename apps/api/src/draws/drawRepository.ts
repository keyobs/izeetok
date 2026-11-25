import type { Database, Prisma } from '@izeetok/database';

export interface DrawDto {
  id: string;
  date: string;
  numbers: number[];
  stars: number[];
  // Decimal string in euros, avoiding floating-point conversion of money.
  jackpot: string | null;
  source: string;
}

export interface DrawQuery {
  limit: number;
  offset: number;
  from?: string;
  to?: string;
}

export interface DrawRepository {
  list(query: DrawQuery): Promise<DrawDto[]>;
  latest(): Promise<DrawDto | null>;
  byId(id: string): Promise<DrawDto | null>;
}

const select = { id: true, date: true, numbers: true, stars: true, jackpot: true, source: true } as const;
type DrawRow = Prisma.DrawGetPayload<{ select: typeof select }>;
const toDto = (draw: DrawRow): DrawDto => ({
  id: draw.id,
  date: draw.date.toISOString().slice(0, 10),
  numbers: draw.numbers,
  stars: draw.stars,
  jackpot: draw.jackpot?.toString() ?? null,
  source: draw.source,
});

export const createDrawRepository = (database: Pick<Database, 'draw'>): DrawRepository => ({
  async list({ limit, offset, from, to }) {
    const rows = await database.draw.findMany({
      select,
      where: {
        date: {
          ...(from ? { gte: new Date(`${from}T00:00:00.000Z`) } : {}),
          ...(to ? { lte: new Date(`${to}T00:00:00.000Z`) } : {}),
        },
      },
      orderBy: { date: 'desc' },
      take: limit,
      skip: offset,
    });
    return rows.map(toDto);
  },
  async latest() {
    const draw = await database.draw.findFirst({ select, orderBy: { date: 'desc' } });
    return draw ? toDto(draw) : null;
  },
  async byId(id) {
    const draw = await database.draw.findUnique({ select, where: { id } });
    return draw ? toDto(draw) : null;
  },
});
