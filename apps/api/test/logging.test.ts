import { setTimeout as sleep } from 'node:timers/promises';
import { Body, Controller, Get, Logger, Module, Param, Post } from '@nestjs/common';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { DrizzleQueryError } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../src/create-app.js';

@Controller('test')
class TestController {
  private readonly logger = new Logger('TestService');

  @Get('links/:token')
  link(@Param('token') _token: string) {
    return {};
  }

  @Post('work')
  async work(@Body() body: { name: string }) {
    await sleep(5); // lets parallel requests overlap
    this.logger.log(`working on ${body.name}`);
    return {};
  }

  @Post('fail')
  fail() {
    throw new Error('broken');
  }

  @Get('warn')
  warn() {
    this.logger.debug('too quiet to be logged');
    this.logger.warn(new DrizzleQueryError('select $1', ['asha@example.com']));
    return {};
  }
}

@Module({ controllers: [TestController] })
class TestModule {}

interface Line {
  level: number;
  msg?: string;
  reqId?: string;
  context?: string;
  req?: unknown;
}

const uuid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
let lines: Line[] = [];
let app: NestFastifyApplication;

beforeAll(async () => {
  app = await buildApp(TestModule, 'info', {
    write: (line) => void lines.push(JSON.parse(line) as Line),
  });
  await app.init();
  await app.getHttpAdapter().getInstance().ready();
});

beforeEach(() => {
  lines = [];
});

afterAll(async () => {
  await app?.close();
});

const http = () => request(app.getHttpServer());
const idOf = (res: request.Response) => res.headers['x-request-id'] as string;

describe('request id', () => {
  it('is the same in the header, the error body and every log line', async () => {
    const res = await http().post('/api/v1/test/fail').send({ name: 'x' });
    expect(res.status).toBe(500);
    expect(idOf(res)).toMatch(uuid);
    expect(res.body.error.requestId).toBe(idOf(res));
    expect(lines.find((line) => line.context === 'ErrorFilter')?.msg).toContain('broken');
    expect(new Set(lines.map((line) => line.reqId))).toEqual(new Set([idOf(res)]));
  });

  it.each([
    ['an unknown address', () => http().get('/api/v1/nope'), 404],
    [
      'broken JSON',
      () => http().post('/api/v1/test/work').type('application/json').send('{"broken":'),
      400,
    ],
  ])('is also sent for %s', async (_case, send, status) => {
    const res = await send();
    expect(res.status).toBe(status);
    expect(idOf(res)).toMatch(uuid);
    expect(res.body.error.requestId).toBe(idOf(res));
  });

  it('does not mix up requests that run at the same time', async () => {
    const names = Array.from({ length: 20 }, (_, i) => `job-${i}`);
    const ids = await Promise.all(
      names.map(async (name) => idOf(await http().post('/api/v1/test/work').send({ name }))),
    );
    expect(new Set(ids).size).toBe(20);
    const logged = lines.filter((line) => line.context === 'TestService');
    expect(Object.fromEntries(logged.map((line) => [line.msg, line.reqId]))).toEqual(
      Object.fromEntries(names.map((name, i) => [`working on ${name}`, ids[i]])),
    );
  });

  it('is still on the log lines when the body arrives after the headers', async () => {
    await app.listen(0, '127.0.0.1');
    const body = new ReadableStream({
      async start(stream) {
        await sleep(50);
        stream.enqueue(new TextEncoder().encode('{"name":"late"}'));
        stream.close();
      },
    });
    const res = await fetch(`${await app.getUrl()}/api/v1/test/work`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body,
      duplex: 'half',
    });
    expect(res.status).toBe(201);
    const logged = lines.find((line) => line.context === 'TestService');
    expect(logged).toMatchObject({
      msg: 'working on late',
      reqId: res.headers.get('x-request-id'),
    });
  });

  it('ignores an id sent by the caller', async () => {
    const res = await http()
      .get('/api/v1/test/links/abc')
      .set({ 'x-request-id': 'fake', 'request-id': 'fake' });
    expect(idOf(res)).toMatch(uuid);
  });
});

describe('log content', () => {
  it('has the route pattern, but no token, query string or address of the caller', async () => {
    await http().get('/api/v1/test/links/secret-token?email=asha@example.com');
    expect(lines.find((line) => line.req)?.req).toEqual({
      method: 'GET',
      route: '/api/v1/test/links/:token',
    });
    expect(JSON.stringify(lines)).not.toMatch(/secret-token|asha|127\.0\.0\.1/);
  });

  it('has no real URL for an unknown address either', async () => {
    await http().get('/api/v1/nope/secret-token');
    expect(lines.length).toBeGreaterThan(0);
    expect(JSON.stringify(lines)).not.toContain('secret-token');
  });

  it('follows LOG_LEVEL and leaves out database values', async () => {
    await http().get('/api/v1/test/warn');
    const logged = lines.filter((line) => line.context === 'TestService');
    expect(logged).toHaveLength(1);
    expect(logged[0]).toMatchObject({ level: 40, msg: expect.stringContaining('select $1') });
    expect(JSON.stringify(lines)).not.toContain('asha');
  });
});
