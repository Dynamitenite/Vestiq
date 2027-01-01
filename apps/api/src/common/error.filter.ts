import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  Logger,
} from '@nestjs/common';
import { type ApiErrorBody, ERROR_STATUS, type ErrorCode } from '@storeflow/shared';
import { AppError, describeError } from './errors.js';

interface Reply {
  sent: boolean;
  status(code: number): Reply;
  send(body: ApiErrorBody): unknown;
}

/** Turns everything that is thrown into the one error shape. Callers never see internal details. */
@Catch()
export class ErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger(ErrorFilter.name);

  catch(error: unknown, host: ArgumentsHost) {
    const http = host.switchToHttp();
    const reply = http.getResponse<Reply>();
    const { status, code, message, details = {} } = toResponse(error);

    if (status >= 500) this.logger.error(describeError(error));
    if (reply.sent) return;
    const requestId = http.getRequest<{ id: string }>().id;
    reply.status(status).send({ error: { code, message, details, requestId } });
  }
}

interface ErrorResponse {
  status: number;
  code: ErrorCode;
  message: string;
  details?: Record<string, unknown>;
}

function toResponse(error: unknown): ErrorResponse {
  if (error instanceof AppError) return error;

  const status = frameworkStatus(error);
  if (status === undefined || status >= 500) {
    return { status: status ?? 500, code: 'INTERNAL_ERROR', message: 'Something went wrong' };
  }
  const message = error instanceof HttpException ? error.message : 'The request is not valid';
  return { status, code: codeFor(status), message };
}

/** Nest errors, and Fastify errors such as a body that is too large. */
function frameworkStatus(error: unknown): number | undefined {
  if (error instanceof HttpException) return error.getStatus();
  const { code, statusCode } = (error ?? {}) as { code?: unknown; statusCode?: unknown };
  const fromFastify = typeof code === 'string' && code.startsWith('FST_');
  return fromFastify && typeof statusCode === 'number' ? statusCode : undefined;
}

// Codes such as INSUFFICIENT_STOCK are missing on purpose: only our own code may send them.
const GENERAL_CODES = [
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'NOT_FOUND',
  'CONFLICT',
  'RATE_LIMITED',
] as const;

function codeFor(status: number): ErrorCode {
  return GENERAL_CODES.find((code) => ERROR_STATUS[code] === status) ?? 'BAD_REQUEST';
}
