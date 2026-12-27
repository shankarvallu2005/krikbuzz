import { describe, expect, it, vi, beforeEach } from 'vitest';
import request from 'supertest';
import express from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../src/config/env';
import { createApp } from '../src/app';
import { authenticate, requireRole } from '../src/middleware/auth';

const { findUserByEmailMock, createUserMock } = vi.hoisted(() => ({
  findUserByEmailMock: vi.fn(),
  createUserMock: vi.fn(),
}));

vi.mock('../src/repositories/userRepository', () => ({
  findUserByEmail: findUserByEmailMock,
  createUser: createUserMock,
}));

const app = createApp();

beforeEach(() => {
  findUserByEmailMock.mockReset();
  createUserMock.mockReset();
});

describe('POST /api/auth/signup', () => {
  it('creates a fan with a hashed password and returns a valid JWT', async () => {
    findUserByEmailMock.mockResolvedValue(null);
    createUserMock.mockImplementation(async (data) => ({
      _id: '507f1f77bcf86cd799439011',
      ...data,
    }));

    const response = await request(app).post('/api/auth/signup').send({
      email: 'Fan@Example.com',
      password: 'password123',
      name: 'Match Fan',
    });

    expect(response.status).toBe(201);
    expect(response.body.user).toMatchObject({
      id: '507f1f77bcf86cd799439011',
      email: 'fan@example.com',
      name: 'Match Fan',
      role: 'fan',
    });
    expect(createUserMock.mock.calls[0][0].passwordHash).not.toBe('password123');
    const payload = jwt.verify(response.body.token, env.jwtSecret) as jwt.JwtPayload;
    expect(payload.sub).toBe('507f1f77bcf86cd799439011');
    expect(payload.role).toBe('fan');
  });

  it('rejects duplicate emails with 409', async () => {
    findUserByEmailMock.mockResolvedValue({ _id: 'id', email: 'fan@example.com' });
    const response = await request(app).post('/api/auth/signup').send({
      email: 'fan@example.com',
      password: 'password123',
      name: 'Match Fan',
    });
    expect(response.status).toBe(409);
    expect(createUserMock).not.toHaveBeenCalled();
  });

  it('validates input and returns 400', async () => {
    const response = await request(app)
      .post('/api/auth/signup')
      .send({ email: 'not-an-email', password: '123', name: 'A' });
    expect(response.status).toBe(400);
    expect(response.body.error).toBe('Validation failed');
  });
});

describe('POST /api/auth/login', () => {
  it('returns a JWT for valid credentials', async () => {
    const bcrypt = await import('bcrypt');
    const passwordHash = await bcrypt.hash('password123', 4);
    findUserByEmailMock.mockResolvedValue({
      _id: '507f1f77bcf86cd799439012',
      email: 'fan@example.com',
      name: 'Match Fan',
      role: 'fan',
      passwordHash,
    });

    const response = await request(app)
      .post('/api/auth/login')
      .send({ email: 'fan@example.com', password: 'password123' });

    expect(response.status).toBe(200);
    expect(response.body.user.role).toBe('fan');
    expect(typeof response.body.token).toBe('string');
  });

  it('rejects wrong passwords with 401', async () => {
    const bcrypt = await import('bcrypt');
    findUserByEmailMock.mockResolvedValue({
      _id: 'id',
      email: 'fan@example.com',
      name: 'Match Fan',
      role: 'fan',
      passwordHash: await bcrypt.hash('correct-password', 4),
    });

    const response = await request(app)
      .post('/api/auth/login')
      .send({ email: 'fan@example.com', password: 'wrong-password' });
    expect(response.status).toBe(401);
  });
});

describe('Authentication and role middleware', () => {
  const protectedApp = express();
  protectedApp.get('/admin-check', authenticate, requireRole('admin'), (_req, res) =>
    res.sendStatus(200),
  );

  it('rejects missing or invalid Bearer tokens', async () => {
    const noToken = await request(protectedApp).get('/admin-check');
    const badToken = await request(protectedApp)
      .get('/admin-check')
      .set('Authorization', 'Bearer invalid');
    expect(noToken.status).toBe(401);
    expect(badToken.status).toBe(401);
  });

  it('enforces admin-only routes on the server', async () => {
    const fanToken = jwt.sign(
      { sub: 'fan-id', email: 'fan@example.com', name: 'Fan', role: 'fan' },
      env.jwtSecret,
    );
    const adminToken = jwt.sign(
      { sub: 'admin-id', email: 'admin@example.com', name: 'Admin', role: 'admin' },
      env.jwtSecret,
    );

    const fanAttempt = await request(protectedApp)
      .get('/admin-check')
      .set('Authorization', `Bearer ${fanToken}`);
    expect(fanAttempt.status).toBe(403);

    const adminAttempt = await request(protectedApp)
      .get('/admin-check')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminAttempt.status).toBe(200);
  });
});
