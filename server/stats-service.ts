import { db } from './db';
import { botStats, type InsertBotStats } from '@shared/schema';
import { eq, desc, count, sql } from 'drizzle-orm';

export class StatsService {
  // Записать событие использования бота
  async recordBotUsage(data: InsertBotStats) {
    try {
      await db.insert(botStats).values(data);
    } catch (error) {
      console.error('Error recording bot usage:', error);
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
      console.error('Error getting general stats:', error);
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
      console.error('Error getting message type stats:', error);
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
        .where(sql`${botStats.timestamp} >= NOW() - INTERVAL '${days} days'`)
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
        general,
        messageTypes,
        queryTypes,
        actionTypes,
        dailyUsers,
        topQueries,
      };
    } catch (error) {
      console.error('Error getting admin stats:', error);
      return null;
    }
  }
}

export const statsService = new StatsService();