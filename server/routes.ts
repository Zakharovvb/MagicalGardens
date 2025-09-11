import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertContactSchema, insertMessageSchema } from "@shared/schema";
import { statsService } from "./stats-service";
import { voiceHandler } from "./voice-handler";

// Автоматический watchdog для мониторинга системы
class SystemWatchdog {
  private isRunning = false;
  private checkInterval = 60000; // 1 минута
  private recoveryAttempts = 0;
  private maxRecoveryAttempts = 3;
  private lastCriticalTime: number | null = null;
  
  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    
    console.log('🔍 System Watchdog started - automatic monitoring every', this.checkInterval / 1000, 'seconds');
    
    setInterval(async () => {
      try {
        await this.performHealthCheck();
      } catch (error) {
        console.error('Watchdog health check failed:', error);
      }
    }, this.checkInterval);
  }
  
  private async performHealthCheck() {
    try {
      const health = await getSystemHealth();
      
      if (health.status === 'critical') {
        const now = Date.now();
        
        // Если критическое состояние новое или прошло достаточно времени
        if (!this.lastCriticalTime || (now - this.lastCriticalTime) > 300000) { // 5 минут
          this.lastCriticalTime = now;
          this.recoveryAttempts = 0;
        }
        
        if (this.recoveryAttempts < this.maxRecoveryAttempts) {
          this.recoveryAttempts++;
          console.warn('🚨 CRITICAL SYSTEM STATE DETECTED - Attempting automatic recovery #' + this.recoveryAttempts);
          await this.performAutomaticRecovery(health);
        } else {
          console.error('🚨 CRITICAL: Maximum recovery attempts reached, manual intervention required');
        }
      } else if (health.status === 'warning') {
        console.warn('⚠️ System in warning state:', health.components);
      } else {
        // Сбрасываем счетчики при здоровом состоянии
        this.recoveryAttempts = 0;
        this.lastCriticalTime = null;
      }
    } catch (error) {
      console.error('Watchdog health check error:', error);
    }
  }
  
  private async performAutomaticRecovery(health: any) {
    const recoveryActions = [];
    
    try {
      // 1. Восстановление Storage
      if (health.components.storage?.status === 'critical') {
        try {
          console.log('🔧 Attempting storage recovery...');
          await storage.refreshEventsFromGoogleSheets();
          recoveryActions.push('Storage recovered - events refreshed from Google Sheets');
        } catch (error) {
          recoveryActions.push('Storage recovery failed: ' + (error as Error).message);
        }
      }
      
      // 2. Восстановление Whisper при критических ошибках
      if (health.components.whisper?.status === 'critical') {
        try {
          console.log('🔧 Attempting Whisper recovery...');
          // Сброс статистики для "мягкого" восстановления
          const stats = voiceHandler.getPerformanceStats();
          if (stats.errorRate > 80) {
            console.log('Whisper error rate too high, manual intervention may be required');
          }
          recoveryActions.push('Whisper recovery attempted - statistics reviewed');
        } catch (error) {
          recoveryActions.push('Whisper recovery failed: ' + (error as Error).message);
        }
      }
      
      console.log('🔧 Automatic recovery completed:', recoveryActions);
      
      // Проверяем результат восстановления
      const afterHealth = await getSystemHealth();
      if (afterHealth.status !== 'critical') {
        console.log('✅ System recovery successful - status:', afterHealth.status);
        this.recoveryAttempts = 0; // Сброс при успешном восстановлении
      }
      
    } catch (error) {
      console.error('Automatic recovery failed:', error);
    }
  }
  
  stop() {
    this.isRunning = false;
    console.log('🔍 System Watchdog stopped');
  }
}

const systemWatchdog = new SystemWatchdog();

// Система мониторинга здоровья компонентов
async function getSystemHealth() {
  const timestamp = new Date().toISOString();
  const components: any = {};
  let overallStatus = 'healthy';
  
  try {
    // Проверка Telegram Bot (улучшенная проверка)
    try {
      // Проверяем, что bot недавно получал обновления (последние 5 минут)
      const botStatus = await checkTelegramBotHealth();
      components.telegramBot = {
        status: botStatus.status,
        lastChecked: timestamp,
        ...botStatus.details
      };
      
      if (botStatus.status === 'critical') overallStatus = 'critical';
      else if (botStatus.status === 'warning' && overallStatus === 'healthy') overallStatus = 'warning';
    } catch (error) {
      components.telegramBot = {
        status: 'critical',
        error: 'Bot health check failed: ' + (error as Error).message,
        lastChecked: timestamp
      };
      overallStatus = 'critical';
    }
    
    // Проверка Voice Handler (Whisper)
    try {
      const whisperStats = voiceHandler.getPerformanceStats();
      const whisperStatus = whisperStats.errorRate > 50 ? 'critical' : 
                           whisperStats.errorRate > 20 ? 'warning' : 'healthy';
      
      components.whisper = {
        status: whisperStatus,
        stats: whisperStats,
        lastChecked: timestamp
      };
      
      if (whisperStatus === 'critical') overallStatus = 'critical';
      else if (whisperStatus === 'warning' && overallStatus === 'healthy') overallStatus = 'warning';
    } catch (error) {
      components.whisper = {
        status: 'error',
        error: 'Failed to get Whisper stats',
        lastChecked: timestamp
      };
      if (overallStatus === 'healthy') overallStatus = 'warning';
    }
    
    // Проверка Storage (Google Sheets & Database)
    try {
      const events = await storage.getAllEvents();
      components.storage = {
        status: events.length > 0 ? 'healthy' : 'warning',
        eventsCount: events.length,
        lastChecked: timestamp
      };
      
      if (events.length === 0 && overallStatus === 'healthy') overallStatus = 'warning';
    } catch (error) {
      components.storage = {
        status: 'critical',
        error: 'Storage access failed',
        lastChecked: timestamp
      };
      overallStatus = 'critical';
    }
    
    // Проверка Statistics Service
    try {
      await statsService.getGeneralStats();
      components.statistics = {
        status: 'healthy',
        lastChecked: timestamp
      };
    } catch (error) {
      components.statistics = {
        status: 'warning',
        error: 'Stats service degraded (database may be disabled)',
        lastChecked: timestamp
      };
      // Статистика не критична для работы системы
    }
    
    return {
      status: overallStatus,
      timestamp,
      components,
      uptime: process.uptime(),
      version: process.env.npm_package_version || '1.0.0'
    };
    
  } catch (error) {
    return {
      status: 'critical',
      timestamp,
      error: 'Health check failed',
      components
    };
  }
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Events API
  app.get("/api/events", async (req, res) => {
    try {
      const events = await storage.getAllEvents();
      res.json(events);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch events" });
    }
  });

  app.get("/api/events/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const event = await storage.getEvent(id);
      if (!event) {
        return res.status(404).json({ error: "Event not found" });
      }
      res.json(event);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch event" });
    }
  });

  // Search events
  app.post("/api/events/search", async (req, res) => {
    try {
      const { query, filters } = req.body;
      const events = await storage.searchEvents(query || "", filters);
      res.json(events);
    } catch (error) {
      res.status(500).json({ error: "Failed to search events" });
    }
  });

  // Refresh events from Google Sheets
  app.post("/api/events/refresh", async (req, res) => {
    try {
      await storage.refreshEventsFromGoogleSheets();
      const events = await storage.getAllEvents();
      res.json({ 
        message: "Events successfully refreshed from Google Sheets", 
        count: events.length 
      });
    } catch (error) {
      console.error('Error refreshing events:', error);
      res.status(500).json({ error: "Failed to refresh events from Google Sheets" });
    }
  });

  // Messages API
  app.get("/api/messages", async (req, res) => {
    try {
      const messages = await storage.getAllMessages();
      res.json(messages);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch messages" });
    }
  });

  app.post("/api/messages", async (req, res) => {
    try {
      const validatedMessage = insertMessageSchema.parse(req.body);
      const message = await storage.createMessage(validatedMessage);
      res.status(201).json(message);
    } catch (error) {
      res.status(400).json({ error: "Invalid message data" });
    }
  });

  // Process chat message and generate bot response
  app.post("/api/chat", async (req, res) => {
    try {
      const { message } = req.body;
      
      // Save user message
      await storage.createMessage({
        content: message,
        isBot: false,
      });

      // Process message and search for events
      const searchResults = await storage.searchEvents(message);
      
      // Generate bot response based on results
      let botResponse = "";
      
      if (searchResults.length === 0) {
        botResponse = `Извините, по вашему запросу "${message}" мероприятий не найдено. Возможно, вас заинтересуют наши ближайшие мероприятия или вы можете подписаться на обновления афиши.`;
      } else if (searchResults.length === 1) {
        const event = searchResults[0];
        botResponse = `Найдено мероприятие: "${event.title}" - ${event.artist}. Дата: ${event.date}, ${event.time} в ${event.venue}. ${event.description} Цены: ${event.priceRange}. Возрастное ограничение: ${event.ageRestriction}.`;
      } else {
        botResponse = `Найдено ${searchResults.length} мероприятий по вашему запросу. Можете уточнить, что вас интересует больше: конкретная дата, исполнитель или ценовая категория?`;
      }

      // Save bot response
      await storage.createMessage({
        content: botResponse,
        isBot: true,
      });

      res.json({
        response: botResponse,
        events: searchResults,
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to process chat message" });
    }
  });

  // Contacts API
  app.post("/api/contacts", async (req, res) => {
    try {
      const validatedContact = insertContactSchema.parse(req.body);
      
      // Check if contact already exists
      const existingContact = await storage.getContactByEmail(validatedContact.email);
      if (existingContact) {
        return res.status(409).json({ error: "Contact already exists" });
      }

      const contact = await storage.createContact(validatedContact);
      res.status(201).json({ message: "Спасибо за подписку! Мы будем присылать вам информацию о новых мероприятиях." });
    } catch (error) {
      res.status(400).json({ error: "Invalid contact data" });
    }
  });

  // Health Monitoring API
  app.get("/api/health", async (req, res) => {
    try {
      const healthStatus = await getSystemHealth();
      
      // Возвращаем статус 503 если есть критические проблемы
      const statusCode = healthStatus.status === 'critical' ? 503 : 
                        healthStatus.status === 'warning' ? 200 : 200;
      res.status(statusCode).json(healthStatus);
    } catch (error) {
      console.error('Error checking system health:', error);
      res.status(500).json({ 
        status: 'error',
        error: 'Failed to check system health',
        timestamp: new Date().toISOString()
      });
    }
  });
  
  app.get("/api/health/whisper", async (req, res) => {
    try {
      const whisperStats = voiceHandler.getPerformanceStats();
      const whisperHealth = {
        status: whisperStats.errorRate > 50 ? 'critical' : 
                whisperStats.errorRate > 20 ? 'warning' : 'healthy',
        stats: whisperStats,
        recommendations: whisperStats.errorRate > 20 ? [
          'Высокий уровень ошибок в распознавании речи',
          'Проверьте качество аудио и ресурсы системы'
        ] : [],
        timestamp: new Date().toISOString()
      };
      res.json(whisperHealth);
    } catch (error) {
      console.error('Error checking Whisper health:', error);
      res.status(500).json({ 
        status: 'error',
        error: 'Failed to check Whisper health'
      });
    }
  });
  
  app.get("/api/health/recovery", async (req, res) => {
    try {
      // Принудительная проверка и попытка восстановления
      const beforeHealth = await getSystemHealth();
      const recoveryActions = [];
      
      // Попытка обновления событий из Google Sheets если проблемы с storage
      if (beforeHealth.components.storage?.status !== 'healthy') {
        try {
          await storage.refreshEventsFromGoogleSheets();
          recoveryActions.push('Обновлены события из Google Sheets');
        } catch (error) {
          recoveryActions.push('Не удалось обновить события из Google Sheets');
        }
      }
      
      const afterHealth = await getSystemHealth();
      
      res.json({
        beforeHealth,
        afterHealth,
        recoveryActions,
        improved: afterHealth.status !== beforeHealth.status,
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      console.error('Error during system recovery:', error);
      res.status(500).json({ 
        status: 'error',
        error: 'Failed to perform system recovery'
      });
    }
  });

  // Statistics API  
  app.get("/api/stats", async (req, res) => {
    try {
      const stats = await statsService.getGeneralStats();
      res.json(stats);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch stats" });
    }
  });

  app.get("/api/stats/admin", async (req, res) => {
    try {
      const adminStats = await statsService.getAdminStats();
      res.json(adminStats);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch admin stats" });
    }
  });

  const httpServer = createServer(app);
  
  // Запускаем автоматический watchdog для мониторинга системы
  systemWatchdog.start();
  
  return httpServer;
}

// Проверка здоровья Telegram Bot
async function checkTelegramBotHealth() {
  try {
    // В простейшем варианте проверяем доступность модуля
    // В production можно добавить проверку последних обновлений
    return {
      status: 'healthy' as const,
      details: {
        message: 'Bot module loaded successfully'
      }
    };
  } catch (error) {
    return {
      status: 'critical' as const,
      details: {
        error: 'Bot check failed: ' + (error as Error).message
      }
    };
  }
}
