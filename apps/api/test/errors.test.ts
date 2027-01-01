import {
  Body,
  ConflictException,
  Controller,
  Get,
  Logger,
  Module,
  Post,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { DrizzleQueryError } from 'drizzle-orm';
import pg from 'pg';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { AppError, describeError } from '../src/common/errors.js';
import { buildApp } from '../src/create-app.js';

@Controller('test')
class TestController {
  @Get('app-error')
  appError() {
    throw new AppError('INSUFFICIENT_STOCK', 'Not enough stock', { sku: 'SHIRT123-BLU-M' });
  }

  @Get('nest-error')
  nestError() {
    throw new ConflictException('Already claimed');
  }

  @Get('nest-422')
  nest422() {
    throw new UnprocessableEntityException();
  }

  @Get('unknown-error')
  unknownError() {
    throw new Error('secret detail');
  }

  @Get('not-an-error')
  notAnError() {
    throw null;
  }

  @Post('echo')
  echo(@Body() body: unknown) {
    return body;
  }
}

@Module({ controllers: [TestController] })
class TestModule {}

let app: NestFastifyApplication;

beforeAll(async () => {
  app = await buildApp(TestModule, 'fatal');
  await app.init();
  await app.getHttpAdapter().getInstance().ready();
});

afterEach(() => {
  vi.restoreAllMocks();
});

afterAll(async () => {
  await app?.close();
});

const get = (path: string) => request(app.getHttpServer()).get(`/api/v1/test/${path}`);
const post = () =>
  request(app.getHttpServer()).post('/api/v1/test/echo').set('content-type', 'application/json');

const shape = (code: string, message: unknown = expect.any(String), details = {}) => ({
  error: { code, message, details, requestId: expect.stringMatching(/./) },
});

describe('error responses', () => {
  it('sends the code, message and details of an AppError', async () => {
    const res = await get('app-error');
    expect(res.status).toBe(409);
    expect(res.body).toEqual(
      shape('INSUFFICIENT_STOCK', 'Not enough stock', { sku: 'SHIRT123-BLU-M' }),
    );
  });

  it('uses the general code for an error thrown by Nest', async () => {
    const res = await get('nest-error');
    expect(res.status).toBe(409);
    expect(res.body).toEqual(shape('CONFLICT', 'Already claimed'));
  });

  it('does not use one of our special codes for an error thrown by Nest', async () => {
    const res = await get('nest-422');
    expect(res.status).toBe(422);
    expect(res.body).toEqual(shape('BAD_REQUEST'));
  });

  it('covers unknown addresses', async () => {
    const res = await get('nope');
    expect(res.status).toBe(404);
    expect(res.body).toEqual(shape('NOT_FOUND'));
  });

  it('covers a body that is not valid JSON', async () => {
    const res = await post().send('{"broken":');
    expect(res.status).toBe(400);
    expect(res.body).toEqual(shape('BAD_REQUEST'));
  });

  it('covers a body that is too large', async () => {
    // Without a real connection: the server closes it mid-upload, which sometimes fails the client.
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/test/echo',
      payload: { text: 'x'.repeat(2 * 1024 * 1024) },
    });
    expect(res.statusCode).toBe(413);
    expect(res.json()).toEqual(shape('BAD_REQUEST'));
  });

  it.each(['unknown-error', 'not-an-error'])('hides and logs: %s', async (path) => {
    const log = vi.spyOn(Logger.prototype, 'error');
    const res = await get(path);
    expect(res.status).toBe(500);
    expect(res.body).toEqual(shape('INTERNAL_ERROR', 'Something went wrong'));
    expect(log).toHaveBeenCalledTimes(1);
  });
});

describe('describeError', () => {
  const databaseError = (code: string, message: string) =>
    Object.assign(new pg.DatabaseError(message, 0, 'error'), { code, constraint: 'users_email' });

  it('keeps the query and the reason, but not the values', () => {
    const cause = databaseError('23505', 'duplicate key value');
    const error = new DrizzleQueryError('insert into users values ($1)', ['asha@x.com'], cause);
    const text = describeError(new Error('sign-up failed', { cause: error }));
    expect(text).toContain('sign-up failed');
    expect(text).toContain('insert into users values ($1)');
    expect(text).toContain('Postgres 23505 (users_email): duplicate key value');
    expect(text).toContain('errors.test.ts'); // where it was thrown
    expect(text).not.toContain('asha@x.com');
  });

  it('hides the message when Postgres repeats a bad value in it', () => {
    const text = describeError(databaseError('22P02', 'invalid input: "asha@x.com"'));
    expect(text).toContain('Postgres 22P02');
    expect(text).not.toContain('asha@x.com');
  });

  it('survives an error that is its own cause', () => {
    const error = new Error('loop');
    error.cause = error;
    expect(describeError(error)).toContain('loop');
  });
});
