import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

// OWASP scrypt profile: 32 MiB per operation. Keep parameters fixed when verifying.
const derive = (password: string, salt: string): Promise<Buffer> => new Promise((resolve, reject) => {
  scrypt(password, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 }, (error, key) => {
    if (error) reject(error);
    else resolve(key);
  });
});

export const hashPassword = async (password: string): Promise<string> => {
  const salt = randomBytes(16).toString('hex');
  return `scrypt-v1$${salt}$${(await derive(password, salt)).toString('hex')}`;
};

export const verifyPassword = async (password: string, encoded: string): Promise<boolean> => {
  const match = /^scrypt-v1\$([a-f0-9]{32})\$([a-f0-9]{128})$/.exec(encoded);
  // Still pay the derivation cost for a nonexistent account or malformed stored hash.
  const key = await derive(password, match?.[1] ?? '0'.repeat(32));
  return match !== null && timingSafeEqual(key, Buffer.from(match[2]!, 'hex'));
};
