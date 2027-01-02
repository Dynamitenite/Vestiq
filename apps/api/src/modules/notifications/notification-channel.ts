export interface NotificationMessage {
  /** An email address. */
  to: string;
  subject: string;
  /** Can hold a secret link, so never save or log it in production. */
  text: string;
}

/**
 * Sends a message to a person. Services ask for this class and never know which kind they get.
 * It is a class, not an interface, because Nest needs something that still exists at runtime.
 */
export abstract class NotificationChannel {
  abstract send(message: NotificationMessage): Promise<void>;
}
