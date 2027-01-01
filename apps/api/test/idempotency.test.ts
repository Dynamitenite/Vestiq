import { Controller, Module, Post } from '@nestjs/common';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { hashRequest, IdempotencyKey } from '../src/common/idempotency.js';
import { buildApp } from '../src/create-app.js';

@Controller('test')
class TestController {
  @Post()
  create(@IdempotencyKey() key: string) {
    return { key };
  }
}

@Module({ controllers: [TestController] })
class TestModule {}

let app: NestFastifyApplication;

beforeAll(async () => {
  app = await buildApp(TestModule, 'fatal');
  await app.init();
});

afterAll(async () => {
  await app?.close();
});

describe('@IdempotencyKey()', () => {
  const send = (headers: Record<string, string>) =>
    app.inject({ method: 'POST', url: '/api/v1/test', headers });

  it('gives the header to the controller', async () => {
    const res = await send({ 'Idempotency-Key': 'abc' });
    expect(res.json()).toEqual({ key: 'abc' });
  });

  it.each([
    ['missing', {}],
    ['empty', { 'Idempotency-Key': '' }],
    ['too long', { 'Idempotency-Key': 'x'.repeat(256) }],
  ])('answers 400 when it is %s', async (_case, headers) => {
    const res = await send(headers);
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe('IDEMPOTENCY_KEY_REQUIRED');
  });
});

describe('hashRequest', () => {
  const lines = [
    { sku: 'A', quantity: 1 },
    { sku: 'B', quantity: 2 },
  ];

  it('ignores the order of fields, at every level', () => {
    expect(hashRequest({ note: 'x', lines })).toBe(
      hashRequest({ lines: lines.map(({ sku, quantity }) => ({ quantity, sku })), note: 'x' }),
    );
  });

  it.each([
    ['a value', { note: 'y', lines }],
    ['the order of a list', { note: 'x', lines: [...lines].reverse() }],
    ['a missing field', { lines }],
  ])('notices a change in %s', (_case, changed) => {
    expect(hashRequest(changed)).not.toBe(hashRequest({ note: 'x', lines }));
  });
});
