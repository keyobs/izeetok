import type { Database, Prisma } from '@izeetok/database';

export interface UserDto {
  id: string;
  email: string;
  name: string | null;
  isAdmin: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateUserInput { email: string; name?: string | null }
export interface UpdateUserInput { email?: string; name?: string | null }
export interface UserPage { limit: number; offset: number }

export class EmailAlreadyExistsError extends Error {
  constructor() { super('Email already exists'); }
}

export interface UserRepository {
  create(input: CreateUserInput): Promise<UserDto>;
  list(page: UserPage): Promise<UserDto[]>;
  byId(id: string): Promise<UserDto | null>;
  update(id: string, input: UpdateUserInput): Promise<UserDto | null>;
  delete(id: string): Promise<boolean>;
}

const select = { id: true, email: true, name: true, isAdmin: true, createdAt: true, updatedAt: true } as const;
type UserRow = Prisma.UserGetPayload<{ select: typeof select }>;
const toDto = (user: UserRow): UserDto => ({
  ...user,
  createdAt: user.createdAt.toISOString(),
  updatedAt: user.updatedAt.toISOString(),
});
const prismaCode = (error: unknown) =>
  error instanceof Error && 'code' in error ? error.code : undefined;
const normalizeName = (name: string | null) => name?.trim() ?? null;

export const createUserRepository = (database: Pick<Database, 'user'>): UserRepository => ({
  async create(input) {
    try {
      const user = await database.user.create({
        // Explicit field selection also protects non-HTTP callers from mass assignment.
        data: { email: input.email.trim().toLowerCase(), name: normalizeName(input.name ?? null) },
        select,
      });
      return toDto(user);
    } catch (error) {
      if (prismaCode(error) === 'P2002') throw new EmailAlreadyExistsError();
      throw error;
    }
  },
  async list({ limit, offset }) {
    const users = await database.user.findMany({ select, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: limit, skip: offset });
    return users.map(toDto);
  },
  async byId(id) {
    const user = await database.user.findUnique({ select, where: { id } });
    return user ? toDto(user) : null;
  },
  async update(id, input) {
    try {
      const user = await database.user.update({
        where: { id },
        select,
        data: {
          ...(input.email !== undefined ? { email: input.email.trim().toLowerCase() } : {}),
          ...(input.name !== undefined ? { name: normalizeName(input.name) } : {}),
        },
      });
      return toDto(user);
    } catch (error) {
      if (prismaCode(error) === 'P2025') return null;
      if (prismaCode(error) === 'P2002') throw new EmailAlreadyExistsError();
      throw error;
    }
  },
  async delete(id) {
    try {
      await database.user.delete({ where: { id }, select: { id: true } });
      return true;
    } catch (error) {
      if (prismaCode(error) === 'P2025') return false;
      throw error;
    }
  },
});
