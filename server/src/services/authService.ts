import bcrypt from 'bcrypt';
import { env } from '../config/env';
import { signToken } from '../middleware/auth';
import { createUser, findUserByEmail } from '../repositories/userRepository';
import type { UserDocument } from '../models/User';
import type { AuthResponse, AuthUser } from '../types';
import { HttpError } from '../utils/HttpError';

const SALT_ROUNDS = 10;

function toAuthUser(user: UserDocument): AuthUser {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
  };
}

export async function signup(input: {
  email: string;
  password: string;
  name: string;
}): Promise<AuthResponse> {
  const email = input.email.toLowerCase().trim();
  if (await findUserByEmail(email)) {
    throw new HttpError(409, 'Email already registered');
  }

  const passwordHash = await bcrypt.hash(input.password, SALT_ROUNDS);
  // Role is assigned on the server only; clients cannot self-promote to admin.
  const role = email === env.adminEmail ? 'admin' : 'fan';
  const user = await createUser({ name: input.name.trim(), email, passwordHash, role });
  const authUser = toAuthUser(user);

  return { token: signToken(authUser), user: authUser };
}

export async function login(input: {
  email: string;
  password: string;
}): Promise<AuthResponse> {
  const user = await findUserByEmail(input.email.toLowerCase().trim(), true);
  if (!user || !(await bcrypt.compare(input.password, user.passwordHash))) {
    throw new HttpError(401, 'Invalid email or password');
  }

  const authUser = toAuthUser(user);
  return { token: signToken(authUser), user: authUser };
}

/** Idempotent bootstrap of the documented admin account. */
export async function seedAdmin(): Promise<void> {
  if (await findUserByEmail(env.adminEmail)) return;
  const passwordHash = await bcrypt.hash(env.adminPassword, SALT_ROUNDS);
  await createUser({
    name: 'Krikbuzz Admin',
    email: env.adminEmail,
    passwordHash,
    role: 'admin',
  });
}
