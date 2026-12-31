import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcrypt';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { AuthService } from './auth.service.js';
import type { UsersService } from '../users/users.service.js';

describe('AuthService', () => {
  let usersService: {
    findByEmail: ReturnType<typeof vi.fn>;
    findByEmailWithPassword: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
  };
  let jwtService: { sign: ReturnType<typeof vi.fn> };
  let authService: AuthService;

  beforeEach(() => {
    usersService = {
      findByEmail: vi.fn(),
      findByEmailWithPassword: vi.fn(),
      create: vi.fn(),
    };
    jwtService = {
      sign: vi.fn().mockReturnValue('signed-jwt-token'),
    };
    authService = new AuthService(
      usersService as unknown as UsersService,
      jwtService as unknown as JwtService,
    );
  });

  it('registers a new user with a hashed password and returns a JWT', async () => {
    usersService.findByEmail.mockResolvedValue(null);
    usersService.create.mockImplementation(async (data) => ({
      id: 'user-1',
      ...data,
      createdAt: new Date('2026-01-01T00:00:00Z'),
    }));

    const result = await authService.register({
      name: 'Ada Lovelace',
      email: 'ADA@EXAMPLE.COM',
      password: 'password123',
    });

    expect(usersService.create).toHaveBeenCalledOnce();
    const createdArg = usersService.create.mock.calls[0][0];
    expect(createdArg.email).toBe('ada@example.com');
    expect(await bcrypt.compare('password123', createdArg.password)).toBe(true);
    expect(result.accessToken).toBe('signed-jwt-token');
    expect(result.user.email).toBe('ada@example.com');
  });

  it('throws ConflictException when email is already registered', async () => {
    usersService.findByEmail.mockResolvedValue({ id: 'existing' });

    await expect(
      authService.register({
        name: 'Ada',
        email: 'ada@example.com',
        password: 'password123',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('logs in with valid credentials', async () => {
    const hash = await bcrypt.hash('secret123', 4);
    usersService.findByEmailWithPassword.mockResolvedValue({
      id: 'user-1',
      name: 'Ada',
      email: 'ada@example.com',
      password: hash,
      createdAt: new Date('2026-01-01T00:00:00Z'),
    });

    const result = await authService.login({
      email: 'ada@example.com',
      password: 'secret123',
    });

    expect(result.accessToken).toBe('signed-jwt-token');
    expect(result.user.id).toBe('user-1');
  });

  it('throws UnauthorizedException for invalid password', async () => {
    const hash = await bcrypt.hash('correct', 4);
    usersService.findByEmailWithPassword.mockResolvedValue({
      id: 'user-1',
      name: 'Ada',
      email: 'ada@example.com',
      password: hash,
    });

    await expect(
      authService.login({
        email: 'ada@example.com',
        password: 'wrong',
      }),
    ).rejects.toThrow(UnauthorizedException);
  });
});
