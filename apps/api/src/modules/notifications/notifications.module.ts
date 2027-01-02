import { Module } from '@nestjs/common';
import { ConsoleChannel } from './console-channel.js';
import { NotificationChannel } from './notification-channel.js';

@Module({
  // To send real email later, change only the class on this line.
  providers: [{ provide: NotificationChannel, useClass: ConsoleChannel }],
  exports: [NotificationChannel],
})
export class NotificationsModule {}
