import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client';
import { BotConnectionsService } from '../bot-connections/bot-connections.service';
import { PrismaService } from '../prisma/prisma.service';
import { TelegramService } from '../telegram/telegram.service';
import {
  analyticsOverviewQuerySchema,
} from './analytics.schemas';
import type {
  AnalyticsOverviewDto,
  AnalyticsPeriodKey,
} from './analytics.types';

const PERIOD_DAYS: Record<AnalyticsPeriodKey, number> = {
  '7d': 7,
  '30d': 30,
  '90d': 90,
  '180d': 180,
};

const RECENT_POSTS_LIMIT = 10;
const PREVIEW_MAX_LENGTH = 80;

type ChannelRecord = {
  id: string;
  telegramChatId: string;
  telegramUsername: string | null;
  title: string | null;
};

type PublishedPostRecord = {
  id: string;
  title: string | null;
  body: string;
  publishedAt: Date | null;
  telegramMessageId: number | null;
  channel: {
    title: string | null;
    telegramUsername: string | null;
  } | null;
};

@Injectable()
export class AnalyticsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly botConnectionsService: BotConnectionsService,
    private readonly telegramService: TelegramService,
  ) {}

  async getOverview(
    userId: string,
    rawQuery: unknown,
  ): Promise<AnalyticsOverviewDto> {
    const parsed = analyticsOverviewQuerySchema.safeParse(rawQuery);
    if (!parsed.success) {
      throw new BadRequestException(
        parsed.error.issues[0]?.message ?? 'Invalid query',
      );
    }

    const query = parsed.data;
    const period = this.resolvePeriodRange(query.period);
    const channelFilter = await this.resolveChannelFilter(userId, query.channelId);

    const postWhere = this.buildPostWhere(userId, channelFilter?.id);

    const [
      publishedCount,
      scheduledCount,
      failedCount,
      draftsCount,
      publishedPostsForChart,
      publishedPosts,
      subscribers,
    ] = await Promise.all([
      this.prisma.post.count({
        where: {
          ...postWhere,
          status: 'published',
          publishedAt: { gte: period.from, lte: period.to },
        },
      }),
      this.prisma.post.count({
        where: {
          ...postWhere,
          status: 'scheduled',
        },
      }),
      this.prisma.post.count({
        where: {
          ...postWhere,
          status: 'failed',
          updatedAt: { gte: period.from, lte: period.to },
        },
      }),
      this.prisma.post.count({
        where: {
          userId,
          ...(channelFilter ? { channelId: channelFilter.id } : {}),
          status: 'draft',
        },
      }),
      this.prisma.post.findMany({
        where: {
          ...postWhere,
          status: 'published',
          publishedAt: { gte: period.from, lte: period.to },
        },
        select: {
          publishedAt: true,
        },
      }),
      this.prisma.post.findMany({
        where: {
          ...postWhere,
          status: 'published',
          publishedAt: { gte: period.from, lte: period.to },
        },
        select: {
          id: true,
          title: true,
          body: true,
          publishedAt: true,
          telegramMessageId: true,
          channel: {
            select: {
              title: true,
              telegramUsername: true,
            },
          },
        },
        orderBy: { publishedAt: 'desc' },
        take: RECENT_POSTS_LIMIT,
      }),
      this.resolveSubscribers(userId, channelFilter),
    ]);

    return {
      period: {
        key: query.period,
        from: this.toDateKey(period.from),
        to: this.toDateKey(period.to),
      },
      channel: channelFilter
        ? {
            id: channelFilter.id,
            title: channelFilter.title,
            telegramUsername: channelFilter.telegramUsername,
          }
        : null,
      kpis: {
        subscribers,
        publishedCount,
        scheduledCount,
        failedCount,
        draftsCount,
      },
      publicationsByDay: this.buildPublicationsByDay(
        publishedPostsForChart,
        period.from,
        period.to,
      ),
      recentPosts: publishedPosts.map((post) => this.toRecentPostDto(post)),
    };
  }

  private resolvePeriodRange(periodKey: AnalyticsPeriodKey): {
    from: Date;
    to: Date;
  } {
    const days = PERIOD_DAYS[periodKey];
    const to = new Date();
    to.setUTCHours(23, 59, 59, 999);

    const from = new Date(to);
    from.setUTCDate(from.getUTCDate() - (days - 1));
    from.setUTCHours(0, 0, 0, 0);

    return { from, to };
  }

  private async resolveChannelFilter(
    userId: string,
    channelId: string | undefined,
  ): Promise<ChannelRecord | null> {
    if (!channelId) {
      return null;
    }

    const channel = await this.prisma.channel.findFirst({
      where: { id: channelId, userId },
      select: {
        id: true,
        telegramChatId: true,
        telegramUsername: true,
        title: true,
      },
    });

    if (!channel) {
      throw new NotFoundException('Channel not found');
    }

    return channel;
  }

  private buildPostWhere(
    userId: string,
    channelId: string | undefined,
  ): Prisma.PostWhereInput {
    return {
      userId,
      ...(channelId ? { channelId } : {}),
    };
  }

  private async resolveSubscribers(
    userId: string,
    channelFilter: ChannelRecord | null,
  ): Promise<number | null> {
    let botToken: string;
    try {
      botToken =
        await this.botConnectionsService.getRequiredActiveTokenForUser(userId);
    } catch {
      return null;
    }

    const channels = channelFilter
      ? [channelFilter]
      : await this.prisma.channel.findMany({
          where: { userId },
          select: {
            id: true,
            telegramChatId: true,
            telegramUsername: true,
            title: true,
          },
        });

    if (channels.length === 0) {
      return null;
    }

    try {
      const counts = await Promise.all(
        channels.map((channel) =>
          this.telegramService.getChatMemberCount(
            botToken,
            channel.telegramChatId,
          ),
        ),
      );
      return counts.reduce((sum, count) => sum + count, 0);
    } catch {
      return null;
    }
  }

  private buildPublicationsByDay(
    publishedPosts: { publishedAt: Date | null }[],
    from: Date,
    to: Date,
  ): { date: string; count: number }[] {
    const countsByDate = new Map<string, number>();

    for (const post of publishedPosts) {
      if (!post.publishedAt) {
        continue;
      }
      const dateKey = this.toDateKey(post.publishedAt);
      countsByDate.set(dateKey, (countsByDate.get(dateKey) ?? 0) + 1);
    }

    const result: { date: string; count: number }[] = [];
    const cursor = new Date(from);
    cursor.setUTCHours(0, 0, 0, 0);
    const end = new Date(to);
    end.setUTCHours(0, 0, 0, 0);

    while (cursor <= end) {
      const dateKey = this.toDateKey(cursor);
      result.push({
        date: dateKey,
        count: countsByDate.get(dateKey) ?? 0,
      });
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }

    return result;
  }

  private toRecentPostDto(post: PublishedPostRecord) {
    const publishedAt = post.publishedAt?.toISOString() ?? new Date().toISOString();
    const channelLabel = this.buildChannelLabel(post.channel);

    return {
      id: post.id,
      title: post.title,
      preview: this.buildPreview(post.title, post.body),
      publishedAt,
      channelLabel,
      telegramPostUrl: this.buildTelegramPostUrl(
        post.channel?.telegramUsername ?? null,
        post.telegramMessageId,
      ),
    };
  }

  private buildPreview(title: string | null, body: string): string {
    const source = title?.trim() || body.trim();
    if (source.length <= PREVIEW_MAX_LENGTH) {
      return source;
    }
    return `${source.slice(0, PREVIEW_MAX_LENGTH).trimEnd()}…`;
  }

  private buildChannelLabel(
    channel: { title: string | null; telegramUsername: string | null } | null,
  ): string | null {
    if (!channel) {
      return null;
    }
    if (channel.telegramUsername) {
      return channel.telegramUsername.startsWith('@')
        ? channel.telegramUsername
        : `@${channel.telegramUsername}`;
    }
    return channel.title || null;
  }

  private buildTelegramPostUrl(
    telegramUsername: string | null,
    telegramMessageId: number | null,
  ): string | null {
    if (!telegramUsername || telegramMessageId === null) {
      return null;
    }
    const cleanUsername = telegramUsername.replace(/^@/, '');
    if (!cleanUsername) {
      return null;
    }
    return `https://t.me/${cleanUsername}/${telegramMessageId}`;
  }

  private toDateKey(date: Date): string {
    return date.toISOString().slice(0, 10);
  }
}
