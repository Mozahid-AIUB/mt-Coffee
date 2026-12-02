
import {
  Injectable,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  Prisma,
  PushChannel,
  PushSubscription,
  UserRole,
} from '@prisma/client';
import webPush from 'web-push';
import { PrismaService } from '../../database/prisma.service';

// Expo's push gateway. Tokens issued to this project need no credentials
// here, so nothing secret is involved.
const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

// Expo accepts at most 100 messages per request
const EXPO_BATCH_SIZE = 100;

interface ExpoPushTicket {
  status: 'ok' | 'error';
  id?: string;
  message?: string;
  details?: { error?: string };
}

@Injectable()
export class PushService {
  private readonly publicKey: string;
  private readonly logger = new Logger(PushService.name);
  constructor(
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    const publicKey = this.configService.getOrThrow<string>(
      'VAPID_PUBLIC_KEY',
    );

    const privateKey = this.configService.getOrThrow<string>(
      'VAPID_PRIVATE_KEY',
    );

    const subject = this.configService.getOrThrow<string>(
      'VAPID_SUBJECT',
    );

    webPush.setVapidDetails(
      subject,
      publicKey,
      privateKey,
    );

    this.publicKey = publicKey;
  }

  getPublicKey(): string {
    return this.publicKey;
  }

/**
 * Stores a device's Expo push token.
 *
 * Expo subscriptions carry no encryption keys of their own — Expo holds the
 * APNs and FCM credentials — so those columns are empty strings. The token
 * is unique, so a device that re-registers updates its row instead of
 * adding another.
 */
async saveExpoToken(userId: string, token: string) {
  const subscription = await this.prisma.pushSubscription.upsert({
    where: { endpoint: token },
    create: {
      userId,
      endpoint: token,
      channel: PushChannel.EXPO,
      p256dh: '',
      auth: '',
    },
    update: {
      userId,
      channel: PushChannel.EXPO,
    },
  });

  return {
    success: true,
    message: 'Device registered for notifications.',
    data: { id: subscription.id },
  };
}

async saveSubscription(
    userId: string,
    subscription: {
      endpoint: string;
      keys: {
        p256dh: string;
        auth: string;
      };
    },
  ) {
    const savedSubscription =
      await this.prisma.pushSubscription.upsert({
        where: {
          endpoint: subscription.endpoint,
        },
        create: {
          userId,
          endpoint: subscription.endpoint,
          p256dh: subscription.keys.p256dh,
          auth: subscription.keys.auth,
        },
        update: {
          userId,
          p256dh: subscription.keys.p256dh,
          auth: subscription.keys.auth,
        },
      });
  
    return {
      success: true,
      message: 'Push subscription saved successfully.',
      data: savedSubscription,
    };
  }
  
  async removeSubscription(
    userId: string,
    endpoint: string,
  ) {
    const result = await this.prisma.pushSubscription.deleteMany({
      where: {
        userId,
        endpoint,
      },
    });
  
    return {
      success: true,
      message: 'Push subscription removed successfully.',
      data: {
        deletedCount: result.count,
      },
    };
  }
  
async notifyAdmins(notification: {
  title: string;
  body: string;
  data?: Record<string, string>;
}) {
  return this.notifyRole(UserRole.ADMIN, notification);
}

async notifyEmployees(notification: {
  title: string;
  body: string;
  data?: Record<string, string>;
}) {
  return this.notifyRole(UserRole.EMPLOYEE, notification);
}

/**
 * Notifies named users rather than a whole role, for anything addressed to
 * the people a query picked out - the lunch check-in reminder, which goes
 * only to those who have not checked in.
 */
async notifyUsers(
  userIds: string[],
  notification: {
    title: string;
    body: string;
    data?: Record<string, string>;
  },
) {
  if (userIds.length === 0) {
    return { sentCount: 0, removedCount: 0, failedCount: 0 };
  }

  return this.deliver(
    { userId: { in: userIds }, user: { is: { isActive: true } } },
    notification,
    `${userIds.length} user(s)`,
  );
}

private async notifyRole(
  role: UserRole,
  notification: {
    title: string;
    body: string;
    data?: Record<string, string>;
  },
) {
  return this.deliver(
    { user: { is: { role, isActive: true } } },
    notification,
    role,
  );
}

/**
 * Sends one notification to every subscription matching `where`, dropping
 * the ones the push service reports as gone.
 */
private async deliver(
  where: Prisma.PushSubscriptionWhereInput,
  notification: {
    title: string;
    body: string;
    data?: Record<string, string>;
  },
  audience: string,
) {
  const subscriptions =
    await this.prisma.pushSubscription.findMany({ where });

  // Browsers and phones take entirely different protocols, so each set goes
  // to its own sender and the counts are added up afterwards.
  const webSubscriptions = subscriptions.filter(
    (s) => s.channel === PushChannel.WEB_PUSH,
  );
  const expoSubscriptions = subscriptions.filter(
    (s) => s.channel === PushChannel.EXPO,
  );

  const [web, expo] = await Promise.all([
    this.sendWebPush(webSubscriptions, notification),
    this.sendExpoPush(expoSubscriptions, notification),
  ]);

  const result = {
    sentCount: web.sentCount + expo.sentCount,
    removedCount: web.removedCount + expo.removedCount,
    failedCount: web.failedCount + expo.failedCount,
  };

  this.logger.log(
    `Notified ${audience}: ${result.sentCount} sent, ` +
      `${result.failedCount} failed, ${result.removedCount} expired, ` +
      `out of ${subscriptions.length} subscription(s).`,
  );

  return result;
}

/** Browsers, over the Web Push protocol. */
private async sendWebPush(
  subscriptions: PushSubscription[],
  notification: {
    title: string;
    body: string;
    data?: Record<string, string>;
  },
) {
  let sentCount = 0;
  let removedCount = 0;
  let failedCount = 0;

  await Promise.all(
    subscriptions.map(async (subscription) => {
      try {
        await webPush.sendNotification(
          {
            endpoint: subscription.endpoint,
            keys: {
              p256dh: subscription.p256dh,
              auth: subscription.auth,
            },
          },
          JSON.stringify(notification),
        );

        sentCount++;
      } catch (error: unknown) {
        const { statusCode, body } = error as {
          statusCode?: number;
          body?: string;
        };

        // 404 and 410 mean the browser threw the subscription away
        if (statusCode === 404 || statusCode === 410) {
          await this.prisma.pushSubscription.deleteMany({
            where: { id: subscription.id },
          });

          removedCount++;
        } else {
          failedCount++;

          this.logger.error(
            `Web push failed for subscription ${subscription.id} ` +
              `(status ${statusCode ?? 'unknown'}): ${body ?? String(error)}`,
          );
        }
      }
    }),
  );

  return { sentCount, removedCount, failedCount };
}

/**
 * Phones, through Expo's push service, which fans out to APNs and FCM.
 *
 * Expo takes up to 100 messages per request and answers with one ticket per
 * message, in the order they were sent. A ticket carrying
 * DeviceNotRegistered means the app was uninstalled or the token rotated,
 * so that subscription is dropped — the same handling as a 410 from Web
 * Push.
 */
private async sendExpoPush(
  subscriptions: PushSubscription[],
  notification: {
    title: string;
    body: string;
    data?: Record<string, string>;
  },
) {
  if (subscriptions.length === 0) {
    return { sentCount: 0, removedCount: 0, failedCount: 0 };
  }

  let sentCount = 0;
  let removedCount = 0;
  let failedCount = 0;

  for (let i = 0; i < subscriptions.length; i += EXPO_BATCH_SIZE) {
    const batch = subscriptions.slice(i, i + EXPO_BATCH_SIZE);

    const messages = batch.map((subscription) => ({
      to: subscription.endpoint,
      title: notification.title,
      body: notification.body,
      data: notification.data,
      sound: 'default',
      // Android needs the channel the app creates on first launch
      channelId: 'default',
    }));

    try {
      const response = await fetch(EXPO_PUSH_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(messages),
      });

      if (!response.ok) {
        failedCount += batch.length;
        this.logger.error(
          `Expo push rejected a batch of ${batch.length}: ` +
            `HTTP ${response.status} ${await response.text()}`,
        );
        continue;
      }

      const payload = (await response.json()) as {
        data?: ExpoPushTicket[];
      };

      const tickets = payload.data ?? [];

      // Tickets come back in the order the messages were sent
      await Promise.all(
        batch.map(async (subscription, index) => {
          const ticket = tickets[index];

          if (ticket?.status === 'ok') {
            sentCount++;
            return;
          }

          if (ticket?.details?.error === 'DeviceNotRegistered') {
            await this.prisma.pushSubscription.deleteMany({
              where: { id: subscription.id },
            });
            removedCount++;
            return;
          }

          failedCount++;
          this.logger.error(
            `Expo push failed for subscription ${subscription.id}: ` +
              `${ticket?.message ?? 'no ticket returned'}`,
          );
        }),
      );
    } catch (error) {
      // The request itself did not complete: no network, or Expo is down
      failedCount += batch.length;
      this.logger.error(
        `Could not reach the Expo push service for ${batch.length} device(s).`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  return { sentCount, removedCount, failedCount };
}

}
