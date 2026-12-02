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

export const userSelect = { id: true, email: true, name: true, isAdmin: true, createdAt: true, updatedAt: true } as const;
type UserRow = Prisma.UserGetPayload<{ select: typeof userSelect }>;
export const toUserDto = (user: UserRow): UserDto => ({
  id: user.id,
  email: user.email,
  name: user.name,
  isAdmin: user.isAdmin,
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
        select: userSelect,
      });
      return toUserDto(user);
    } catch (error) {
      if (prismaCode(error) === 'P2002') throw new EmailAlreadyExistsError();
      throw error;
    }
  },
  async list({ limit, offset }) {
    const users = await database.user.findMany({ select: userSelect, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: limit, skip: offset });
    return users.map(toUserDto);
  },
  async byId(id) {
    const user = await database.user.findUnique({ select: userSelect, where: { id } });
    return user ? toUserDto(user) : null;
  },
  async update(id, input) {
    try {
      const user = await database.user.update({
        where: { id },
        select: userSelect,
        data: {
          ...(input.email !== undefined ? { email: input.email.trim().toLowerCase() } : {}),
          ...(input.name !== undefined ? { name: normalizeName(input.name) } : {}),
        },
      });
      return toUserDto(user);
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
