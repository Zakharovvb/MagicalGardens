import { db } from './db';
import { botStats, type InsertBotStats } from '@shared/schema';
import { eq, desc, count, sql } from 'drizzle-orm';

export class StatsService {
  // Записать событие использования бота
  async recordBotUsage(data: InsertBotStats) {
    try {
      await db.insert(botStats).values(data);
    } catch (error) {
      // Логируем ошибку но не блокируем работу бота
      console.warn('Stats recording failed, bot continues normally:', (error as Error).message);
      // В production режиме могли бы попробовать переподключиться к БД
      // или записать в локальный файл для последующей синхронизации
    }
  }

  // Получить общую статистику
  async getGeneralStats() {
    try {
      const [totalMessages] = await db
        .select({ count: count() })
        .from(botStats);

      const [uniqueUsers] = await db
        .select({ count: count(sql`DISTINCT ${botStats.userId}`) })
        .from(botStats);

      const [todayMessages] = await db
        .select({ count: count() })
        .from(botStats)
        .where(sql`DATE(${botStats.timestamp}) = CURRENT_DATE`);

      return {
        totalMessages: totalMessages?.count || 0,
        uniqueUsers: uniqueUsers?.count || 0,
        todayMessages: todayMessages?.count || 0,
      };
    } catch (error) {
      console.warn('Database stats unavailable:', (error as Error).message);
      return { totalMessages: 0, uniqueUsers: 0, todayMessages: 0 };
    }
  }

  // Получить статистику по типам сообщений
  async getMessageTypeStats() {
    try {
      const stats = await db
        .select({
          messageType: botStats.messageType,
          count: count(),
        })
        .from(botStats)
        .groupBy(botStats.messageType)
        .orderBy(desc(count()));

      return stats;
    } catch (error) {
      console.warn('Message type stats unavailable:', (error as Error).message);
      return [];
    }
  }

  // Получить статистику по типам запросов
  async getQueryTypeStats() {
    try {
      const stats = await db
        .select({
          queryType: botStats.queryType,
          count: count(),
        })
        .from(botStats)
        .where(sql`${botStats.queryType} IS NOT NULL`)
        .groupBy(botStats.queryType)
        .orderBy(desc(count()));

      return stats;
    } catch (error) {
      console.error('Error getting query type stats:', error);
      return [];
    }
  }

  // Получить статистику по типам действий
  async getActionTypeStats() {
    try {
      const stats = await db
        .select({
          actionType: botStats.actionType,
          count: count(),
        })
        .from(botStats)
        .where(sql`${botStats.actionType} IS NOT NULL`)
        .groupBy(botStats.actionType)
        .orderBy(desc(count()));

      return stats;
    } catch (error) {
      console.error('Error getting action type stats:', error);
      return [];
    }
  }

  // Получить активных пользователей по дням
  async getDailyActiveUsers(days: number = 7) {
    try {
      const stats = await db
        .select({
          date: sql`DATE(${botStats.timestamp})`.as('date'),
          users: count(sql`DISTINCT ${botStats.userId}`),
        })
        .from(botStats)
        .where(sql`${botStats.timestamp} >= NOW() - INTERVAL '7 days'`)
        .groupBy(sql`DATE(${botStats.timestamp})`)
        .orderBy(sql`DATE(${botStats.timestamp})`);

      return stats;
    } catch (error) {
      console.error('Error getting daily active users:', error);
      return [];
    }
  }

  // Получить топ поисковых запросов
  async getTopSearchQueries(limit: number = 10) {
    try {
      const stats = await db
        .select({
          query: botStats.messageContent,
          count: count(),
        })
        .from(botStats)
        .where(sql`${botStats.actionType} = 'search' AND ${botStats.messageContent} IS NOT NULL`)
        .groupBy(botStats.messageContent)
        .orderBy(desc(count()))
        .limit(limit);

      return stats;
    } catch (error) {
      console.error('Error getting top search queries:', error);
      return [];
    }
  }

  // Получить детальную статистику для админа
  async getAdminStats() {
    try {
      const [general, messageTypes, queryTypes, actionTypes, dailyUsers, topQueries] = await Promise.all([
        this.getGeneralStats(),
        this.getMessageTypeStats(),
        this.getQueryTypeStats(),
        this.getActionTypeStats(),
        this.getDailyActiveUsers(7),
        this.getTopSearchQueries(5),
      ]);

      return {
        totalInteractions: general.totalMessages,
        uniqueUsers: general.uniqueUsers,
        searchQueries: queryTypes.find(q => q.queryType === 'search')?.count || 0,
        musicConsultations: actionTypes.find(a => a.actionType === 'music_consultation')?.count || 0,
        activeUsersToday: general.todayMessages,
        messageTypes: messageTypes.reduce((acc, curr) => {
          acc[curr.messageType] = curr.count;
          return acc;
        }, {} as Record<string, number>),
        general,
        queryTypes,
        actionTypes,
        dailyUsers,
        topQueries,
      };
    } catch (error) {
      console.warn('Admin stats unavailable, using fallback data:', (error as Error).message);
      return {
        totalInteractions: 0,
        uniqueUsers: 0,
        searchQueries: 0,
        musicConsultations: 0,
        activeUsersToday: 0,
        messageTypes: { text: 0, voice: 0, video_note: 0, button: 0 },
        general: { totalMessages: 0, uniqueUsers: 0, todayMessages: 0 },
        queryTypes: [],
        actionTypes: [],
        dailyUsers: [],
        topQueries: []
      };
    }
  }
}

export const statsService = new StatsService();