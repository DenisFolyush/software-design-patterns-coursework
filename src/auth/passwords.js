import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derive = promisify(scrypt);
const options = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

export async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const key = await derive(password, salt, 64, options);
  return `${salt}:${key.toString('hex')}`;
}

export async function verifyPassword(password, encoded) {
  const [salt, expected] = encoded.split(':');
  const actual = await derive(password, salt, 64, options);
  const buffer = Buffer.from(expected, 'hex');
  return actual.length === buffer.length && timingSafeEqual(actual, buffer);
}
