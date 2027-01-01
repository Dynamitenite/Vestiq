import { type ArgumentMetadata, Injectable, StandardSchemaValidationPipe } from '@nestjs/common';
import { AppError } from './errors.js';

/**
 * Checks every input that has a schema: `@Body({ schema: loginSchema }) input: LoginInput`.
 * The same schema also appears in the API docs.
 */
@Injectable()
export class InputPipe extends StandardSchemaValidationPipe {
  constructor() {
    super({
      exceptionFactory: (issues) => {
        // One message per field, so a form can show each one next to its input.
        const fields: Record<string, string> = {};
        for (const { path = [], message } of issues) {
          const name = path.map((part) => (typeof part === 'object' ? part.key : part)).join('.');
          fields[name || 'value'] ??= message;
        }
        return new AppError('BAD_REQUEST', 'Some values are missing or not valid', { fields });
      },
    });
  }

  override transform<T>(value: T, metadata: ArgumentMetadata): Promise<T> {
    // A request without a body should name the missing fields, like an empty one does.
    const input = metadata.type === 'body' ? (value ?? {}) : value;
    return super.transform(input as T, metadata);
  }
}
