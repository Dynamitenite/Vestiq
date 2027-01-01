import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';
import type { LoggerService } from '@nestjs/common';
import { FastifyAdapter } from '@nestjs/platform-fastify';
import type { Env } from '@vestiq/shared';
import { describeError } from './errors.js';

// Taken from Nest's own types, so that fastify does not have to be a direct dependency.
type Server = ReturnType<FastifyAdapter['get']>;
type Log = Server['log'];
type Level = Env['LOG_LEVEL'];

/** Where log lines go. Tests pass their own to read them; otherwise it is the console. */
export interface LogStream {
  write(line: string): void;
}

/** Remembers which request the running code belongs to, so nobody has to pass the id around. */
const currentRequest = new AsyncLocalStorage<Log>();

/** The HTTP server: gives every request an id, and writes that id on all of its log lines. */
export function createAdapter(level: Level, stream?: LogStream): FastifyAdapter {
  const adapter = new FastifyAdapter({
    genReqId: () => randomUUID(),
    // The web app passes on the visitor's address. Believe it only from our own network,
    // so nobody on the internet can send a fake one.
    trustProxy: ['loopback', 'uniquelocal'],
    requestIdHeader: false, // always our own id: one sent by a caller could be fake or repeated
    logger: {
      level,
      stream,
      serializers: {
        // The route pattern, never the real URL: that can contain an invitation token or a search.
        req: (request: { method?: string; routeOptions?: { url?: string } }) => ({
          method: request.method,
          route: request.routeOptions?.url,
        }),
        err: describeError as never, // typed for an object, but text is fine in the log
      },
    },
  });
  const server: Server = adapter.getInstance();
  server.addHook('onRequest', (request, reply, done) => {
    reply.header('x-request-id', request.id);
    currentRequest.run(request.log, done); // everything after this knows its request
  });
  return adapter;
}

/** Sends everything written with Nest's Logger to the same log, with the id of the current request. */
export class AppLogger implements LoggerService {
  constructor(private readonly appLog: Log) {}

  fatal = (message: unknown, ...rest: unknown[]) => this.write('fatal', message, rest);
  error = (message: unknown, ...rest: unknown[]) => this.write('error', message, rest);
  warn = (message: unknown, ...rest: unknown[]) => this.write('warn', message, rest);
  log = (message: unknown, ...rest: unknown[]) => this.write('info', message, rest);
  debug = (message: unknown, ...rest: unknown[]) => this.write('debug', message, rest);
  verbose = (message: unknown, ...rest: unknown[]) => this.write('trace', message, rest);

  private write(level: Level, message: unknown, rest: unknown[]) {
    // Nest puts the name given to `new Logger(name)` last.
    const context = rest.at(-1);
    const extra = rest.slice(0, -1).filter((value) => value !== undefined);
    const fields = { context, ...(extra.length > 0 && { extra: extra.map(safe) }) };
    const log = currentRequest.getStore() ?? this.appLog;
    const text = safe(message);
    if (typeof text === 'string') log[level](fields, text);
    else log[level]({ ...fields, data: text });
  }
}

const safe = (value: unknown) => (value instanceof Error ? describeError(value) : value);
