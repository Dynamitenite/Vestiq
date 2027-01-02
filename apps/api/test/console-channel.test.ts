import { Module } from '@nestjs/common';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { loadEnv } from '@vestiq/shared';
import { afterEach, expect, it } from 'vitest';
import { buildApp } from '../src/create-app.js';
import { EnvModule } from '../src/env.module.js';
import { NotificationChannel } from '../src/modules/notifications/notification-channel.js';
import { NotificationsModule } from '../src/modules/notifications/notifications.module.js';

@Module({})
class TestModule {}

const message = {
  to: 'asha@example.com',
  subject: 'Reset your password',
  text: 'Open http://localhost:3000/reset-password?token=secret-token',
};

let app: NestFastifyApplication | undefined;

afterEach(async () => {
  await app?.close();
});

/** Sends the message through the real module, and returns what the terminal shows. */
async function logOf(NODE_ENV: string): Promise<string> {
  const env = loadEnv({
    NODE_ENV,
    DATABASE_URL: 'postgres://unused',
    SESSION_SECRET: 'x'.repeat(32),
  });
  const lines: string[] = [];
  const imports = [EnvModule.register(env), NotificationsModule];
  app = await buildApp({ module: TestModule, imports }, 'info', {
    write: (line) => lines.push(line),
  });
  await app.get(NotificationChannel, { strict: false }).send(message);
  return lines.filter((line) => line.includes('"context":"Notification"')).join('');
}

it('prints the whole message in development, without the email address', async () => {
  const log = await logOf('development');
  expect(log).toContain(`${message.subject}: ${message.text}`);
  expect(log).not.toContain(message.to);
});

it('never prints the link in production, but warns that nothing was sent', async () => {
  const log = await logOf('production');
  expect(log).toContain('Not sent, because no email service is set up: Reset your password');
  expect(log).not.toContain('secret-token');
  expect(log).not.toContain(message.to);
});
