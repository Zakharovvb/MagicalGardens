import TelegramBot from 'node-telegram-bot-api';
import { storage } from './storage';
import { FAQ_RESPONSES, generateContactResponse, findBestResponse } from './knowledge-base';
import { googleSheetsService } from './google-sheets';
import { voiceHandler } from './voice-handler';
import type { Event } from '@shared/schema';
import fs from 'fs';
import https from 'https';

// FAQ keywords detection
function checkForFAQKeywords(query: string): string | null {
  const lowercaseQuery = query.toLowerCase();
  
  if (lowercaseQuery.includes('билет') || lowercaseQuery.includes('купить') || lowercaseQuery.includes('заказать')) {
    return FAQ_RESPONSES.билеты;
  }
  
  if (lowercaseQuery.includes('контакт') || lowercaseQuery.includes('телефон') || lowercaseQuery.includes('звонить')) {
    return FAQ_RESPONSES.контакты;
  }
  
  if (lowercaseQuery.includes('адрес') || lowercaseQuery.includes('где находится') || lowercaseQuery.includes('как добраться')) {
    return FAQ_RESPONSES.адрес;
  }
  
  if (lowercaseQuery.includes('время') || lowercaseQuery.includes('часы') || lowercaseQuery.includes('расписание') || lowercaseQuery.includes('график')) {
    return FAQ_RESPONSES.время;
  }
  
  if (lowercaseQuery.includes('оператор') || lowercaseQuery.includes('человек') || lowercaseQuery.includes('администратор')) {
    return generateContactResponse('оператор');
  }
  
  return null;
}

// Smart query parsing function
function parseSmartQuery(query: string): {
  keywords: string[];
  filters: {
    genre?: string;
    venue?: string;
    priceMax?: number;
    date?: string;
    timeOfDay?: 'day' | 'evening';
    audienceType?: 'kids' | 'family' | 'adult';
  };
} {
  const normalizedQuery = query.toLowerCase();
  const keywords: string[] = [];
  const filters: any = {};

  // Date parsing with current dates
  const getCurrentDates = () => {
    const now = new Date();
    const today = new Date(now);
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    
    const currentDay = now.getDay();
    const saturday = new Date(now);
    const sunday = new Date(now);
    
    if (currentDay === 0) {
      saturday.setDate(saturday.getDate() + 6);
      sunday.setDate(sunday.getDate() + 7);
    } else if (currentDay === 6) {
      saturday.setDate(saturday.getDate());
      sunday.setDate(sunday.getDate() + 1);
    } else {
      saturday.setDate(saturday.getDate() + (6 - currentDay));
      sunday.setDate(sunday.getDate() + (7 - currentDay));
    }
    
    const formatDate = (date: Date) => {
      const day = String(date.getDate()).padStart(2, '0');
      const month = String(date.getMonth() + 1).padStart(2, '0');
      return `${day}.${month}`;
    };
    
    return {
      today: formatDate(today),
      tomorrow: formatDate(tomorrow),
      saturday: formatDate(saturday),
      sunday: formatDate(sunday)
    };
  };

  const dates = getCurrentDates();
  const matchedDates: string[] = [];

  if (normalizedQuery.includes('сегодня')) {
    matchedDates.push(dates.today);
  }
  if (normalizedQuery.includes('завтра')) {
    matchedDates.push(dates.tomorrow);
  }
  if (normalizedQuery.includes('выходные') || normalizedQuery.includes('выходных')) {
    matchedDates.push(dates.saturday, dates.sunday);
  }
  if (normalizedQuery.includes('субботу') || normalizedQuery.includes('суббота')) {
    matchedDates.push(dates.saturday);
  }
  if (normalizedQuery.includes('воскресенье') || normalizedQuery.includes('воскресенья')) {
    matchedDates.push(dates.sunday);
  }

  if (matchedDates.length > 0) {
    filters.date = matchedDates.join('|');
  }

  // Проверка на составные названия (исполнители + жанры)
  const compositePatterns = [
    'классика рока',
    'рок классика', 
    'симфонический рок',
    'джаз фьюжн',
    'поп рок'
  ];

  let isCompositeSearch = false;
  compositePatterns.forEach(pattern => {
    if (normalizedQuery.includes(pattern)) {
      // Для составных названий ищем по всему названию как ключевому слову
      keywords.push(...pattern.split(' '));
      isCompositeSearch = true;
    }
  });

  // Genre parsing (только если не составной поиск)
  if (!isCompositeSearch) {
    const genreMap = {
      'джаз': 'джаз',
      'классика': 'классика',
      'классический': 'классика',
      'симфон': 'классика',
      'народный': 'фолк',
      'детский': 'детские',
      'детские': 'детские'
    };

    Object.entries(genreMap).forEach(([key, value]) => {
      if (normalizedQuery.includes(key)) {
        filters.genre = value;
      }
    });
  }

  // Time of day
  if (normalizedQuery.includes('днем') || normalizedQuery.includes('дневной') || normalizedQuery.includes('утром')) {
    filters.timeOfDay = 'day';
  }
  if (normalizedQuery.includes('вечером') || normalizedQuery.includes('вечерний')) {
    filters.timeOfDay = 'evening';
  }

  // Audience type
  if (normalizedQuery.includes('детям') || normalizedQuery.includes('детский') || normalizedQuery.includes('детские')) {
    filters.audienceType = 'kids';
    filters.genre = 'детские';
  }

  // Проверка на конкретную дату в формате "6 июля", "06 июля", "6-го июля" и т.д.
  const datePattern = /(\d{1,2})\s*(?:-го)?\s*(января|февраля|марта|апреля|мая|июня|июля|августа|сентября|октября|ноября|декабря)/i;
  const dateMatch = normalizedQuery.match(datePattern);
  
  if (dateMatch) {
    const day = dateMatch[1];
    const monthName = dateMatch[2].toLowerCase();
    
    const monthNumbers: { [key: string]: string } = {
      'января': '01', 'февраля': '02', 'марта': '03', 'апреля': '04',
      'мая': '05', 'июня': '06', 'июля': '07', 'августа': '08',
      'сентября': '09', 'октября': '10', 'ноября': '11', 'декабря': '12'
    };
    
    const monthNumber = monthNumbers[monthName];
    if (monthNumber) {
      filters.date = `${day.padStart(2, '0')}.${monthNumber}`;
    }
  }

  // Extract remaining keywords
  const excludeWords = [
    'сегодня', 'завтра', 'выходные', 'суббота', 'воскресенье',
    'днем', 'вечером', 'дневной', 'вечерний', 'утром',
    'детям', 'детский', 'детские', 'концерт', 'билет', 'билеты',
    'января', 'февраля', 'марта', 'апреля', 'мая', 'июня',
    'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'
  ];
  
  const words = normalizedQuery.split(/\s+/);
  words.forEach(word => {
    if (word.length > 2 && 
        !excludeWords.includes(word) &&
        !word.match(/^\d+$/)) {
      keywords.push(word);
    }
  });

  return { keywords, filters };
}

// Generate bot response
function generateBotResponse(query: string, results: Event[]): string {
  if (results.length === 0) {
    // Специальная обработка для музыкальных жанров
    const genreQueries = ['рок', 'роковая', 'джаз', 'джазовая', 'блюз', 'поп', 'популярная', 'электронная', 'танцевальная', 'дискотека', 'классика', 'классическая', 'камерная', 'хоровая', 'вокальная', 'инструментальная'];
    const queryLower = query.toLowerCase();
    const isGenreQuery = genreQueries.some(genre => queryLower.includes(genre));
    
    if (isGenreQuery) {
      return `По запросу "${query}" мероприятий не найдено. 
      
В данный момент в репертуаре филармонии представлены:
🎼 Классическая музыка (симфонические концерты)
🎭 Хоровая музыка  
🎵 Камерная музыка
🎪 Детские программы
🎨 Народная музыка (ОРНИ)

Попробуйте написать или сказать один из этих жанров, либо свяжитесь с нашим оператором для получения дополнительной информации.`;
    }
    
    return `По запросу "${query}" мероприятий не найдено. Попробуйте написать или сказать другие критерии поиска, либо свяжитесь с нашим оператором для получения более подробной информации.`;
  }
  
  const count = results.length;
  const eventWord = count === 1 ? 'мероприятие' : count < 5 ? 'мероприятия' : 'мероприятий';
  
  return `Найдено ${count} ${eventWord} по запросу "${query}":`;
}

const TELEGRAM_TOKEN = process.env.TELEGRAM_BOT_TOKEN || '';

interface UserContext {
  lastQuery?: string;
  lastQueryType?: 'general' | 'pushkin' | 'children';
  lastResults?: Event[];
}

// Список администраторов (укажите ваш Telegram ID)
const ADMIN_IDS = [459915410, 5792078184]; // Замените на ваши реальные ID

export class PhilharmonicTelegramBot {
  private bot: TelegramBot;
  private isPolling = false;
  private userContexts: Map<number, UserContext> = new Map();
  private userIds: Set<number> = new Set(); // Хранение ID всех пользователей

  constructor() {
    console.log('Initializing Telegram bot...');
    this.bot = new TelegramBot(TELEGRAM_TOKEN, { 
      polling: false  // Отключаем автополling
    });
    
    // Добавляем обработчик для успешного запуска polling
    this.bot.on('polling_error', (error) => {
      console.error('Telegram polling error:', error);
      // При конфликте ждем и пытаемся заново
      if (error.message.includes('409') || error.message.includes('Conflict')) {
        console.log('Polling conflict detected, waiting before retry...');
        setTimeout(() => {
          if (!this.isPolling) {
            this.startBot();
          }
        }, 5000);
      }
    });

    this.setupHandlers();
    
    // Запускаем с задержкой, чтобы избежать конфликтов
    setTimeout(() => {
      this.startBot();
    }, 2000);
    
    console.log('Telegram bot initialized with token:', TELEGRAM_TOKEN ? 'Token present' : 'No token');
  }

  private async startBot() {
    if (this.isPolling) {
      console.log('Bot is already polling, stopping first...');
      await this.stopBot();
    }

    try {
      // Добавляем небольшую задержку перед запуском
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      await this.bot.startPolling({
        polling: {
          interval: 1000,
          params: {
            timeout: 10
          }
        }
      });
      this.isPolling = true;
      console.log('Telegram bot polling started successfully');
    } catch (error) {
      console.error('Failed to start polling:', error);
      this.isPolling = false;
    }
  }

  public async stopBot() {
    if (!this.isPolling) {
      return;
    }

    try {
      await this.bot.stopPolling({ reason: 'Restarting bot instance' });
      this.isPolling = false;
      console.log('Telegram bot polling stopped');
      
      // Добавляем задержку для полной остановки
      await new Promise(resolve => setTimeout(resolve, 500));
    } catch (error) {
      console.error('Error stopping bot:', error);
      this.isPolling = false;
    }
  }

  private setupHandlers() {
    // Добавляем обработчики событий для диагностики
    this.bot.on('error', (error) => {
      console.error('Telegram bot error:', error);
    });

    // Обработка команды /start
    this.bot.onText(/\/start/, (msg) => {
      console.log('Received /start command from user:', msg.from?.username || msg.from?.id);
      const chatId = msg.chat.id;
      const welcomeMessage = `Добро пожаловать в Хабаровскую краевую филармонию! 🎼

Я помогу вам:
• Найти интересные мероприятия
• Получить информацию о билетах
• Связаться с нами
• Узнать адреса и время работы

Попробуйте написать "рок", "дискотека 90-х" или используйте команды ниже!`;

      const options = {
        reply_markup: {
          keyboard: [
            [{ text: '🎫 Билеты' }, { text: '📞 Связаться с нами' }],
            [{ text: '🎵 Найти концерты' }, { text: '🕐 Время работы' }],
            [{ text: '📍 Адрес' }, { text: '🔄 Начало' }],
            [{ text: '🎭 Пушкинская карта' }, { text: '👶 Для детей' }]
          ],
          resize_keyboard: true,
          one_time_keyboard: false
        }
      };

      this.bot.sendMessage(chatId, welcomeMessage, options).then(() => {
        console.log('Welcome message sent successfully to', chatId);
      }).catch((error) => {
        console.error('Failed to send welcome message:', error);
      });
    });

    // Обработка callback кнопок
    this.bot.on('callback_query', async (callbackQuery) => {
      const msg = callbackQuery.message;
      const data = callbackQuery.data;
      
      if (!msg || !data) return;
      
      const chatId = msg.chat.id;
      
      if (data.startsWith('details_')) {
        const eventId = parseInt(data.replace('details_', ''));
        const event = await storage.getEvent(eventId);
        
        if (event) {
          await this.sendDetailedEventCard(chatId, event);
        } else {
          await this.bot.sendMessage(chatId, 'Событие не найдено');
        }
        
        // Подтверждение обработки callback
        await this.bot.answerCallbackQuery(callbackQuery.id);
      }
    });

    // Обработка всех текстовых сообщений
    this.bot.on('message', async (msg) => {
      console.log('Received message:', msg.text, 'from user:', msg.from?.username || msg.from?.id);
      if (msg.text && !msg.text.startsWith('/')) {
        await this.handleTextMessage(msg);
      }
    });

    // Обработка голосовых сообщений
    this.bot.on('voice', async (msg) => {
      console.log('Received voice message from user:', msg.from?.username || msg.from?.id);
      await this.handleVoiceMessage(msg);
    });

    // Обработка видео сообщений (кружки)
    this.bot.on('video_note', async (msg) => {
      console.log('Received video note from user:', msg.from?.username || msg.from?.id);
      await this.handleVideoNoteMessage(msg);
    });
  }

  private async handleTextMessage(msg: TelegramBot.Message) {
    const chatId = msg.chat.id;
    const userText = msg.text || '';

    // Сохраняем ID пользователя
    this.userIds.add(chatId);

    console.log(`[handleTextMessage] Processing: "${userText}" from chat: ${chatId}`);
    
    // Проверяем админские команды
    if (ADMIN_IDS.includes(chatId)) {
      if (userText.startsWith('/admin_broadcast ')) {
        await this.handleAdminBroadcast(chatId, userText.substring(16));
        return;
      }
      
      if (userText === '/admin_stats') {
        await this.handleAdminStats(chatId);
        return;
      }
      
      if (userText === '/admin_maintenance_on') {
        await this.handleMaintenanceMode(chatId, true);
        return;
      }
      
      if (userText === '/admin_maintenance_off') {
        await this.handleMaintenanceMode(chatId, false);
        return;
      }
    }

    try {
      // Обработка кнопок клавиатуры
      if (userText === '🎫 Билеты') {
        await this.handleBillets(chatId);
        return;
      }

      if (userText === '📞 Связаться с нами') {
        await this.handleContactsAndInfo(chatId);
        return;
      }

      if (userText === '📍 Адрес') {
        await this.handleAddress(chatId);
        return;
      }

      if (userText === '🕐 Время работы') {
        await this.handleWorkingHours(chatId);
        return;
      }

      if (userText === '🎵 Найти концерты') {
        await this.bot.sendMessage(chatId, 
          'Напишите или скажите что ищете: жанр музыки, название группы или дату концерта.\n\nНапример: "рок", "дискотека 90-х", "классическая музыка"');
        return;
      }

      if (userText === '🎭 Пушкинская карта') {
        await this.handlePushkinCard(chatId);
        return;
      }

      if (userText === '👶 Для детей') {
        await this.handleChildrenEvents(chatId);
        return;
      }

      if (userText === '🔄 Начало') {
        await this.handleRestart(chatId);
        return;
      }

      // Проверка на вежливые фразы (приветствия, благодарности, прощания)
      const politeResponse = findBestResponse(userText);
      if (politeResponse) {
        console.log(`[DEBUG] Polite response triggered for: "${userText}"`);
        await this.bot.sendMessage(chatId, politeResponse);
        return;
      }

      // Проверяем составные запросы с билетами - приоритизируем поиск вместо FAQ
      const ticketKeywords = ['билеты', 'касса', 'купить билеты', 'заказать билеты', 'стоимость билетов', 'цена билетов', 'цены', 'сколько стоит'];
      const timeKeywords = ['сегодня', 'завтра', 'выходные', 'суббота', 'воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'утром', 'днем', 'вечером', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
      const placeKeywords = ['филармония', 'зал', 'сцена', 'концертный зал', 'где', 'место'];
      const artistKeywords = ['орни', 'двасо', 'хор', 'капелла', 'оркестр', 'плотникова', 'глория', 'николаева', 'русу'];
      
      const hasTickets = ticketKeywords.some(keyword => userText.toLowerCase().includes(keyword));
      const hasTimeOrPlace = timeKeywords.some(keyword => userText.toLowerCase().includes(keyword)) || 
                            placeKeywords.some(keyword => userText.toLowerCase().includes(keyword)) ||
                            artistKeywords.some(keyword => userText.toLowerCase().includes(keyword));
      
      let skipFAQ = false;
      if (hasTickets && hasTimeOrPlace) {
        console.log('Composite query detected in text: tickets + search criteria, prioritizing search over FAQ');
        skipFAQ = true; // Пропускаем FAQ и переходим к поиску
      }

      // Проверка FAQ (только если не составной запрос)
      if (!skipFAQ) {
        const faqResponse = checkForFAQKeywords(userText);
        if (faqResponse) {
          console.log(`[DEBUG] FAQ response triggered for: "${userText}"`);
          await this.bot.sendMessage(chatId, faqResponse);
          return;
        }
      }

      // Специальная обработка запросов "все" и "все концерты"
      if (this.isShowAllQuery(userText)) {
        console.log('Show all query detected:', userText);
        const userContext = this.userContexts.get(chatId);
        
        // Если есть контекст последнего запроса, используем его
        if (userContext && userContext.lastResults && userContext.lastResults.length > 0) {
          console.log(`Using context from last ${userContext.lastQueryType} query`);
          const events = userContext.lastResults;
          
          let responseText = '';
          switch (userContext.lastQueryType) {
            case 'pushkin':
              responseText = `🎭 Все мероприятия по Пушкинской карте (${events.length}):`;
              break;
            case 'children':
              responseText = `👶 Все детские мероприятия (${events.length}):`;
              break;
            default:
              responseText = `Все найденные мероприятия (${events.length}):`;
          }
          
          await this.bot.sendMessage(chatId, responseText);
          
          // Отправка карточек событий из контекста
          for (const event of events) {
            await this.sendEventCard(chatId, event);
          }
          console.log('Context-based event cards sent successfully');
          return;
        }
        
        // Если контекста нет, показываем все мероприятия
        const allEvents = await storage.getAllEvents();
        console.log('Found all events count:', allEvents.length);
        
        const responseText = `Все мероприятия (${allEvents.length}):`;
        await this.bot.sendMessage(chatId, responseText);
        
        // Отправка всех карточек событий
        for (const event of allEvents) {
          await this.sendEventCard(chatId, event);
        }
        console.log('All event cards sent successfully');
        return;
      }

      // Интеллектуальный поиск событий с парсингом запроса
      console.log('Starting smart query parsing for:', userText);
      try {
        // Расширяем запрос синонимами
        const expandedQuery = this.expandQueryWithSynonyms(userText);
        console.log('Original query:', userText, '-> Expanded query:', expandedQuery);
        
        const parsedQuery = parseSmartQuery(expandedQuery);
        console.log('Parsed query result:', JSON.stringify(parsedQuery, null, 2));
        
        console.log('Searching events with keywords:', parsedQuery.keywords.join(' '), 'and filters:', parsedQuery.filters);
        const events = await storage.searchEvents(parsedQuery.keywords.join(' '), parsedQuery.filters);
        console.log('Found events count:', events.length);
        
        // Сохраняем контекст поискового запроса
        this.userContexts.set(chatId, {
          lastQuery: userText,
          lastQueryType: 'general',
          lastResults: events
        });
        
        // Проверяем, является ли это специфическим жанровым запросом
        const genreQueries = ['рок', 'роковая', 'джаз', 'джазовая', 'блюз', 'поп', 'популярная', 'электронная', 'танцевальная', 'дискотека', 'классика', 'классическая', 'камерная', 'хоровая', 'вокальная', 'инструментальная'];
        const isSpecificGenreQuery = genreQueries.some(genre => userText.toLowerCase().includes(genre));

        // Если запрос был общим (но не жанровым) и результатов мало/нет, предлагаем показать все события
        if (this.isGeneralQuery(userText) && !this.isShowAllQuery(userText) && !isSpecificGenreQuery) {
          if (events.length > 3) {
            // Много результатов - предлагаем уточнение
            await this.sendRefinementSuggestion(chatId, events, userText);
            return;
          } else if (events.length === 0) {
            // Нет результатов по общему запросу - предлагаем все события
            const allEvents = await storage.getAllEvents();
            await this.sendRefinementSuggestion(chatId, allEvents, 'все мероприятия');
            return;
          }
        }
        
        const botResponse = generateBotResponse(userText, events);
        console.log('Bot response generated:', botResponse);

        await this.bot.sendMessage(chatId, botResponse);
        console.log('Bot response sent successfully');

        // Отправка карточек событий
        if (events.length > 0) {
          console.log('Sending event cards...');
          for (const event of events) {
            await this.sendEventCard(chatId, event);
          }
          console.log('Event cards sent successfully');
        }
      } catch (searchError) {
        console.error('Error in search logic:', searchError);
        console.error('Search error stack:', (searchError as Error)?.stack);
        throw searchError;
      }

    } catch (error) {
      console.error('Telegram bot error:', error);
      await this.bot.sendMessage(chatId, 
        'Произошла ошибка при обработке запроса. Попробуйте еще раз или свяжитесь с оператором.');
    }
  }

  private async handleBillets(chatId: number) {
    await this.bot.sendMessage(chatId, FAQ_RESPONSES.билеты);
  }

  private async handleContactsAndInfo(chatId: number) {
    const contactResponse = `Касса: +7 (4212) 31-63-68
Администрация зала: +7 (4212) 32-59-19
Отдел продаж: +7 (4212) 32-89-51
Email: habfil@mail.ru
Сайт: phildv.ru
https://vk.com/phildv 
https://t.me/filarmoniya_khv 

Или посетите кассу по адресу ул. Шевченко, 7`;
    
    await this.bot.sendMessage(chatId, contactResponse);
  }

  private async handleAddress(chatId: number) {
    await this.bot.sendMessage(chatId, FAQ_RESPONSES.адрес);
  }

  private async handleWorkingHours(chatId: number) {
    await this.bot.sendMessage(chatId, FAQ_RESPONSES.время);
  }

  private async sendEventCard(chatId: number, event: Event) {
    const shortEventCard = `🎵 ${event.title}
${event.artist ? `👤 ${event.artist}` : ''}
📅 ${event.date} в ${event.time}
📍 ${event.venue}
💰 ${event.priceRange}
${event.ageRestriction ? `🔞 ${event.ageRestriction}` : ''}

${event.ticketUrl ? `🎫 Купить билеты: ${event.ticketUrl}` : '📞 Билеты по телефону: +7 (4212) 32-29-81'}`;

    const keyboard = {
      inline_keyboard: [[
        { text: '📖 Подробнее', callback_data: `details_${event.id}` }
      ]]
    };

    await this.bot.sendMessage(chatId, shortEventCard, {
      reply_markup: keyboard
    });
  }

  private async sendDetailedEventCard(chatId: number, event: Event) {
    const detailedEventCard = `🎵 ${event.title}
${event.artist ? `👤 ${event.artist}` : ''}
📅 ${event.date} в ${event.time}
📍 ${event.venue}
💰 ${event.priceRange}
${event.ageRestriction ? `🔞 ${event.ageRestriction}` : ''}

📋 Описание:
${event.description}

${event.ticketUrl ? `🎫 Купить билеты: ${event.ticketUrl}` : '📞 Билеты по телефону: +7 (4212) 32-29-81'}`;

    await this.bot.sendMessage(chatId, detailedEventCard);
  }

  private async handlePushkinCard(chatId: number) {
    try {
      console.log('Fetching Pushkin Card events...');
      const events = await googleSheetsService.fetchPushkinCardEvents();
      
      // Сохраняем контекст пользователя
      this.userContexts.set(chatId, {
        lastQuery: 'Пушкинская карта',
        lastQueryType: 'pushkin',
        lastResults: events
      });
      
      if (events.length === 0) {
        await this.bot.sendMessage(chatId, 
          '🎭 К сожалению, в данный момент мероприятий по Пушкинской карте не запланировано.\n\nСледите за обновлениями на нашем сайте phildv.ru');
        return;
      }

      // Если много событий, предлагаем уточнение
      if (events.length > 3) {
        await this.sendRefinementSuggestion(chatId, events, 'Пушкинская карта');
        return;
      }

      const responseText = `🎭 **Мероприятия по Пушкинской карте** (${events.length}):`;
      await this.bot.sendMessage(chatId, responseText, { parse_mode: 'Markdown' });

      // Отправка карточек событий
      for (const event of events) {
        await this.sendEventCard(chatId, event);
      }
    } catch (error) {
      console.error('Error fetching Pushkin Card events:', error);
      await this.bot.sendMessage(chatId, 
        'Произошла ошибка при загрузке мероприятий по Пушкинской карте. Попробуйте позже или свяжитесь с оператором.');
    }
  }

  private async handleChildrenEvents(chatId: number) {
    try {
      console.log('Fetching children events...');
      const events = await googleSheetsService.fetchChildrenEvents();
      
      // Сохраняем контекст пользователя
      this.userContexts.set(chatId, {
        lastQuery: 'Детские мероприятия',
        lastQueryType: 'children',
        lastResults: events
      });
      
      if (events.length === 0) {
        await this.bot.sendMessage(chatId, 
          '👶 В данный момент детских мероприятий не запланировано.\n\nСледите за обновлениями на нашем сайте phildv.ru');
        return;
      }

      const responseText = `👶 **Детские мероприятия** (${events.length}):`;
      await this.bot.sendMessage(chatId, responseText, { parse_mode: 'Markdown' });

      // Отправка карточек событий
      for (const event of events) {
        await this.sendEventCard(chatId, event);
      }
    } catch (error) {
      console.error('Error fetching children events:', error);
      await this.bot.sendMessage(chatId, 
        'Произошла ошибка при загрузке детских мероприятий. Попробуйте позже или свяжитесь с оператором.');
    }
  }

  private isGeneralQuery(query: string): boolean {
    const generalQueries = [
      'концерт', 'концерты', 'концертах', 'концертов', 'мероприятие', 'мероприятия', 'событие', 'события',
      'да', 'хорошо', 'ок', 'покажи', 'покажите', 'найди', 'найдите',
      'что есть', 'что будет', 'расскажи', 'расскажите', 'музыка', 'музыку',
      'программа', 'программы', 'репертуар', 'афиша'
    ];
    
    const normalizedQuery = query.toLowerCase().trim();
    return generalQueries.some(general => 
      normalizedQuery === general || 
      normalizedQuery.includes(general)
    );
  }

  private isShowAllQuery(query: string): boolean {
    const showAllQueries = [
      'все', 'всё', 'всех', 'всем', 'всего',
      'покажи все', 'покажите все', 'покажи всё', 'покажите всё',
      'показать все', 'показать всё', 'все мероприятия', 'все концерты',
      'всё покажи', 'всё показать', 'хочу все', 'хочу всё',
      'дай все', 'дайте все', 'выведи все', 'выведите все'
    ];
    
    const normalizedQuery = query.toLowerCase().trim();
    return showAllQueries.some(showAll => 
      normalizedQuery === showAll || 
      normalizedQuery.includes(showAll)
    );
  }

  private async sendRefinementSuggestion(chatId: number, events: Event[], originalQuery: string) {
    // Анализируем доступные фильтры
    const uniqueDates = events.map(e => e.date).filter((date, i, arr) => arr.indexOf(date) === i).sort();
    const uniqueVenues = events.map(e => e.venue).filter((venue, i, arr) => venue && arr.indexOf(venue) === i);
    const uniqueGenres = events.map(e => e.genre).filter((genre, i, arr) => genre && genre !== 'Концерт' && arr.indexOf(genre) === i);
    const uniqueArtists = events.map(e => e.artist).filter((artist, i, arr) => artist && arr.indexOf(artist) === i);

    let message = `Найдено ${events.length} мероприятий по запросу "${originalQuery}".\n\n`;
    message += '🔍 Уточните поиск:\n\n';

    // Предлагаем даты (первые 4)
    if (uniqueDates.length > 1) {
      message += '📅 **По дате:**\n';
      uniqueDates.slice(0, 4).forEach(date => {
        message += `• ${date}\n`;
      });
      if (uniqueDates.length > 4) {
        message += `• и ещё ${uniqueDates.length - 4} дат...\n`;
      }
      message += '\n';
    }

    // Предлагаем коллективы (первые 3)
    if (uniqueArtists.length > 1) {
      message += '🎭 **По коллективу:**\n';
      uniqueArtists.slice(0, 3).forEach(artist => {
        message += `• ${artist}\n`;
      });
      if (uniqueArtists.length > 3) {
        message += `• и ещё ${uniqueArtists.length - 3} коллективов...\n`;
      }
      message += '\n';
    }

    // Предлагаем жанры (первые 3)
    if (uniqueGenres.length > 1) {
      message += '🎵 **По жанру:**\n';
      uniqueGenres.slice(0, 3).forEach(genre => {
        message += `• ${genre}\n`;
      });
      if (uniqueGenres.length > 3) {
        message += `• и ещё ${uniqueGenres.length - 3} жанров...\n`;
      }
      message += '\n';
    }

    // Предлагаем места (первые 2)
    if (uniqueVenues.length > 1) {
      message += '📍 **По месту:**\n';
      uniqueVenues.slice(0, 2).forEach(venue => {
        message += `• ${venue}\n`;
      });
      if (uniqueVenues.length > 2) {
        message += `• и ещё ${uniqueVenues.length - 2} мест...\n`;
      }
      message += '\n';
    }

    message += '💡 Напишите или скажите конкретную дату, название коллектива или жанр для уточнения поиска.\n';
    message += 'Например: "5 июля", "Хоровая капелла", "Джаз"';

    await this.bot.sendMessage(chatId, message, { parse_mode: 'Markdown' });
  }

  private async handleRestart(chatId: number) {
    console.log('Restarting dialog for user:', chatId);
    
    // Очищаем контекст пользователя
    this.userContexts.delete(chatId);
    
    // Отправляем приветственное сообщение как при /start
    const greetings = [
      '🎭 Добро пожаловать в Хабаровскую краевую филармонию!',
      '🎼 Здравствуйте! Рад приветствовать Вас в филармонии!',
      '🎵 Добро пожаловать! Давайте найдем для Вас идеальный концерт!'
    ];
    const greeting = greetings[Math.floor(Math.random() * greetings.length)];

    const welcomeMessage = `${greeting}

Я помогу Вам:
🎫 Найти и забронировать билеты
🎼 Подобрать концерты по вкусу
📞 Получить контактную информацию
🏛️ Узнать расписание и адреса

Попробуйте написать "рок", "дискотека 90-х" или используйте команды ниже!`;

    const options = {
      reply_markup: {
        keyboard: [
          [{ text: '🎫 Билеты' }, { text: '📞 Связаться с нами' }],
          [{ text: '🎵 Найти концерты' }, { text: '🕐 Время работы' }],
          [{ text: '📍 Адрес' }, { text: '🔄 Начало' }],
          [{ text: '🎭 Пушкинская карта' }, { text: '👶 Для детей' }]
        ],
        resize_keyboard: true,
        one_time_keyboard: false
      }
    };

    await this.bot.sendMessage(chatId, welcomeMessage, options);
    console.log('Dialog restarted successfully for user:', chatId);
  }

  private expandQueryWithSynonyms(query: string): string {
    const synonyms = {
      // Оркестры и коллективы на основе реальных данных из таблицы
      'орни': 'русский оркестр орни',
      'русский оркестр': 'русский оркестр орни',
      'двасо': 'дальневосточный академический симфонический оркестр',
      'дальневосточный': 'дальневосточный академический симфонический',
      'симфонический': 'дальневосточный академический симфонический',
      'симфонический оркестр': 'дальневосточный академический симфонический',
      'хоровая капелла': 'хоровая капелла',
      'капелла': 'хоровая капелла',
      'хор': 'хоровая капелла',
      
      // Исполнители и солисты (из реальных данных таблицы)
      'плотникова': 'плотникова',
      'глория': 'глория',
      'николаева': 'николаева',
      'юлия николаева': 'николаева',
      'юля николаева': 'николаева',
      'ирина русу': 'русу',
      'русу': 'русу',
      'дальний восток': 'дальневосточный',
      'востоке': 'дальневосточный',
      'востока': 'дальневосточный',
      'дальнего востока': 'дальневосточный',
      'дальневосточного': 'дальневосточный',
      
      // Народная музыка и ОРНИ (все варианты)
      'народная музыка': 'русский оркестр орни',
      'народная': 'русский оркестр орни', 
      'фольклор': 'русский оркестр орни',
      'народные инструменты': 'русский оркестр орни',
      'оркестр народных инструментов': 'русский оркестр орни',
      'народный оркестр': 'русский оркестр орни',
      'народники': 'русский оркестр орни',
      'оркестр русских народных инструментов': 'русский оркестр орни',
      
      // Детские мероприятия
      'детские мероприятия': 'для детей',
      'детские концерты': 'для детей',
      'детское': 'для детей',
      'ребенок': 'для детей',
      'малыши': 'для детей',
      'дошкольники': 'для детей',
      'школьники': 'для детей',
      
      // Пушкинская карта
      'пушкинская карта': 'пушкинская карта',
      'пушкинская': 'пушкинская карта',
      'карта': 'пушкинская карта',
      'пушкин': 'пушкинская карта',
      'молодежная карта': 'пушкинская карта',
      'льготные билеты': 'пушкинская карта',
      
      // Билеты и касса
      'билеты': 'билеты касса',
      'касса': 'билеты касса',
      'продажа билетов': 'билеты касса',
      'купить билеты': 'билеты касса',
      'заказать билеты': 'билеты касса',
      'стоимость билетов': 'билеты касса',
      'цена билетов': 'билеты касса',
      'цены': 'билеты касса',
      'сколько стоит': 'билеты касса',
      
      // Контакты и адрес
      'контакты': 'контакты телефон',
      'телефон': 'контакты телефон',
      'номер телефона': 'контакты телефон',
      'как связаться': 'контакты телефон',
      'связаться': 'контакты телефон',
      'адрес': 'адрес филармония',
      'где находится': 'адрес филармония',
      'как добраться': 'адрес филармония',
      'местоположение': 'адрес филармония',
      'расположение': 'адрес филармония',
      
      // Время работы
      'время работы': 'время работы расписание',
      'расписание': 'время работы расписание',
      'график работы': 'время работы расписание',
      'режим работы': 'время работы расписание',
      'когда работает': 'время работы расписание',
      'часы работы': 'время работы расписание',
      
      // Жанры и стили - классика
      'рок': 'рок rock роковая',
      'рок-музыка': 'рок rock роковая',
      'роковая музыка': 'рок rock роковая',
      'джаз': 'джаз jazz джазовая',
      'джазовая музыка': 'джаз jazz джазовая',
      'классика': 'классическая',
      'классическая музыка': 'классическая',
      'симфония': 'классическая',

      'камерная музыка': 'камерная',
      'камерная': 'камерная',
      'соната': 'камерная',
      'квартет': 'камерная',
      'трио': 'камерная',
      
      // Хоровая и вокальная (хоровая уже определена выше)
      'хоровая музыка': 'хоровая',
      'вокал': 'вокальная',
      'вокальная': 'вокальная',
      'пение': 'вокальная',
      'певец': 'вокальная',
      'певица': 'вокальная',
      'песни': 'вокальная',
      'романсы': 'вокальная',
      'арии': 'вокальная',
      
      // Современная музыка
      'поп': 'популярная',
      'популярная музыка': 'популярная',
      'эстрада': 'популярная',
      'эстрадная': 'популярная',
      'танцевальная': 'танцевальная',
      'дискотека': 'танцевальная',
      'танцы': 'танцевальная',
      'балет': 'танцевальная',
      
      // Инструментальная
      'инструментальная': 'инструментальная',
      'оркестровая': 'оркестровая',
      'фортепиано': 'фортепианная',
      'пианино': 'фортепианная',
      'скрипка': 'скрипичная',
      'виолончель': 'струнная',
      'гитара': 'гитарная',
      'орган': 'органная',
      
      // Возрастные категории
      'детский': 'детские',
      'детская': 'детские',
      'семейный': 'семейный',
      'взрослый': 'взрослых',
      'для всей семьи': 'семейный',
      'семейное': 'семейный',
      
      // Общие термины поиска
      'мероприятие': 'концерт',
      'мероприятия': 'концерты',
      'события': 'концерты',
      'программа': 'концерт',
      'программы': 'концерты',
      'репертуар': 'концерты',
      'афиша': 'концерты',
      'что посмотреть': 'концерты',
      'что послушать': 'концерты',
      'шоу': 'концерт представление',
      'представление': 'концерт',
      'спектакль': 'концерт',
      'выступление': 'концерт',
      'исполнение': 'концерт',
      
      // Дополнительные музыкальные термины
      'солист': 'солист',
      'соло': 'солист',
      'дуэт': 'дуэт',
      'ансамбль': 'ансамбль',
      'культурная программа': 'программа',
      'культурное мероприятие': 'мероприятие',
      'творческий вечер': 'вечер',
      'благотворительный концерт': 'концерт',
      'гала-концерт': 'концерт',
      'фестиваль': 'фестиваль',
      'конкурс': 'конкурс',
      'мастер-класс': 'мастер-класс',
      'лекция': 'лекция',
      'встреча': 'встреча',
      'премьера': 'премьера',
      'дебют': 'дебют',
      'гастроли': 'гастроли',
      'абонемент': 'абонемент',
      'сезон': 'сезон',
      'открытие сезона': 'сезон',
      'закрытие сезона': 'сезон',
      
      // Составные фразы для улучшения поиска
      'найти концерт': 'концерт',
      'найти мероприятие': 'мероприятие',
      'посмотреть программу': 'программа',
      'узнать расписание': 'расписание',
      'что идет': 'концерты',
      'что есть': 'концерты',
      'что сегодня': 'сегодня',
      'что завтра': 'завтра',
      'есть ли': 'есть',
      'будет ли': 'будет',
      'когда будет': 'когда',
      'где посмотреть': 'где',
      'как попасть': 'как',
      'сколько стоят билеты': 'стоимость',
      'цена билета': 'цена',
      'стоимость билета': 'стоимость',
      'покупка билета': 'билеты',
      'заказ билета': 'билеты',
      'бронь билета': 'билеты'
    };

    let expandedQuery = query.toLowerCase().trim();
    
    // Применяем синонимы только один раз для избежания рекурсии
    const appliedSynonyms: string[] = [];
    
    for (const [key, value] of Object.entries(synonyms)) {
      const keyLower = key.toLowerCase();
      if (expandedQuery.includes(keyLower) && !appliedSynonyms.includes(keyLower)) {
        expandedQuery = expandedQuery.replace(new RegExp(keyLower, 'gi'), value);
        appliedSynonyms.push(keyLower);
        console.log(`Synonym applied: "${key}" -> "${value}"`);
      }
    }
    
    return expandedQuery;
  }

  // Методы для обработки голосовых сообщений
  private async handleVoiceMessage(msg: TelegramBot.Message) {
    const chatId = msg.chat.id;
    
    // Сохраняем ID пользователя
    this.userIds.add(chatId);

    try {
      await this.bot.sendMessage(chatId, '🎤 Обрабатываю голосовое сообщение...');

      if (!msg.voice) {
        await this.bot.sendMessage(chatId, 'Ошибка: голосовое сообщение не найдено');
        return;
      }

      // Получаем ссылку на файл
      const fileLink = await this.bot.getFileLink(msg.voice.file_id);
      console.log('Voice file link:', fileLink);

      // Скачиваем аудио файл
      const audioBuffer = await this.downloadFile(fileLink);
      console.log('Downloaded voice message, size:', audioBuffer.length);

      // Распознаем речь
      const transcribedText = await voiceHandler.transcribeAudio(audioBuffer);
      console.log('Transcribed text:', transcribedText);

      if (!transcribedText.trim()) {
        await this.bot.sendMessage(chatId, 'Не удалось распознать речь. Попробуйте говорить четче, скажите заново или напишите текстом.');
        return;
      }

      // Специальная обработка для основных команд бота
      const lowerText = transcribedText.toLowerCase();
      
      // Детские мероприятия
      const childrenKeywords = ['детские', 'детям', 'детей', 'малыши', 'дошкольники', 'школьники', 'ребенок', 'детское', 'детские мероприятия', 'детские концерты'];
      if (childrenKeywords.some(keyword => lowerText.includes(keyword))) {
        console.log('Children event detected in voice, redirecting to children button');
        await this.bot.sendMessage(chatId, `📝 Я услышал: "${transcribedText}"`);
        await this.handleChildrenEvents(chatId);
        return;
      }
      
      // Пушкинская карта
      const pushkinKeywords = ['пушкинская карта', 'пушкинская', 'карта', 'пушкин', 'молодежная карта', 'льготные билеты'];
      if (pushkinKeywords.some(keyword => lowerText.includes(keyword))) {
        console.log('Pushkin card detected in voice, redirecting to Pushkin button');
        await this.bot.sendMessage(chatId, `📝 Я услышал: "${transcribedText}"`);
        await this.handlePushkinCard(chatId);
        return;
      }
      
      // Проверяем билеты с приоритизацией составных запросов
      const ticketKeywords = ['билеты', 'касса', 'продажа билетов', 'купить билеты', 'заказать билеты', 'стоимость билетов', 'цена билетов', 'цены', 'сколько стоит'];
      const timeKeywords = ['сегодня', 'завтра', 'выходные', 'суббота', 'воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'утром', 'днем', 'вечером', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
      const placeKeywords = ['филармония', 'зал', 'сцена', 'концертный зал', 'где', 'место'];
      const artistKeywords = ['орни', 'двасо', 'хор', 'капелла', 'оркестр', 'плотникова', 'глория', 'николаева', 'русу'];
      
      const hasTickets = ticketKeywords.some(keyword => lowerText.includes(keyword));
      const hasTimeOrPlace = timeKeywords.some(keyword => lowerText.includes(keyword)) || 
                            placeKeywords.some(keyword => lowerText.includes(keyword)) ||
                            artistKeywords.some(keyword => lowerText.includes(keyword));
      
      if (hasTickets && hasTimeOrPlace) {
        console.log('Composite query detected: tickets + search criteria, prioritizing search');
        await this.bot.sendMessage(chatId, `📝 Я услышал: "${transcribedText}"`);
        // Продолжаем к поиску событий вместо перенаправления на билеты
      } else if (hasTickets) {
        console.log('Tickets detected in voice, redirecting to tickets');
        await this.bot.sendMessage(chatId, `📝 Я услышал: "${transcribedText}"`);
        await this.handleBillets(chatId);
        return;
      }
      
      // Контакты
      const contactKeywords = ['контакты', 'телефон', 'номер телефона', 'как связаться', 'связаться'];
      if (contactKeywords.some(keyword => lowerText.includes(keyword))) {
        console.log('Contacts detected in voice, redirecting to contacts');
        await this.bot.sendMessage(chatId, `📝 Я услышал: "${transcribedText}"`);
        await this.handleContactsAndInfo(chatId);
        return;
      }
      
      // Адрес
      const addressKeywords = ['адрес', 'где находится', 'как добраться', 'местоположение', 'расположение'];
      if (addressKeywords.some(keyword => lowerText.includes(keyword))) {
        console.log('Address detected in voice, redirecting to address');
        await this.bot.sendMessage(chatId, `📝 Я услышал: "${transcribedText}"`);
        await this.handleAddress(chatId);
        return;
      }
      
      // Время работы
      const scheduleKeywords = ['время работы', 'расписание', 'график работы', 'режим работы', 'когда работает', 'часы работы'];
      if (scheduleKeywords.some(keyword => lowerText.includes(keyword))) {
        console.log('Schedule detected in voice, redirecting to working hours');
        await this.bot.sendMessage(chatId, `📝 Я услышал: "${transcribedText}"`);
        await this.handleWorkingHours(chatId);
        return;
      }

      // Отправляем результат распознавания
      await this.bot.sendMessage(chatId, `📝 Я услышал: "${transcribedText}"`);

      // Обрабатываем как обычное текстовое сообщение
      const fakeTextMessage = { ...msg, text: transcribedText };
      await this.handleTextMessage(fakeTextMessage as TelegramBot.Message);

    } catch (error) {
      console.error('Error processing voice message:', error);
      await this.bot.sendMessage(chatId, 
        'Произошла ошибка при обработке голосового сообщения. Попробуйте еще раз, скажите заново или напишите текстом.');
    }
  }

  private async handleVideoNoteMessage(msg: TelegramBot.Message) {
    const chatId = msg.chat.id;
    
    // Сохраняем ID пользователя
    this.userIds.add(chatId);

    try {
      await this.bot.sendMessage(chatId, '🎥 Обрабатываю видео сообщение...');

      if (!msg.video_note) {
        await this.bot.sendMessage(chatId, 'Ошибка: видео сообщение не найдено');
        return;
      }

      // Получаем ссылку на файл
      const fileLink = await this.bot.getFileLink(msg.video_note.file_id);
      console.log('Video note file link:', fileLink);

      // Скачиваем видео файл
      const videoBuffer = await this.downloadFile(fileLink);
      console.log('Downloaded video note, size:', videoBuffer.length);

      // Извлекаем аудио и распознаем речь
      const transcribedText = await voiceHandler.transcribeAudio(videoBuffer);
      console.log('Transcribed text from video:', transcribedText);

      if (!transcribedText.trim()) {
        await this.bot.sendMessage(chatId, 'Не удалось распознать речь из видео. Попробуйте говорить четче, скажите заново или напишите текстом.');
        return;
      }

      // Отправляем результат распознавания
      await this.bot.sendMessage(chatId, `📝 Я услышал: "${transcribedText}"`);

      // Обрабатываем как обычное текстовое сообщение
      const fakeTextMessage = { ...msg, text: transcribedText };
      await this.handleTextMessage(fakeTextMessage as TelegramBot.Message);

    } catch (error) {
      console.error('Error processing video note:', error);
      await this.bot.sendMessage(chatId, 
        'Произошла ошибка при обработке видео сообщения. Попробуйте еще раз, скажите заново или напишите текстом.');
    }
  }

  private async downloadFile(fileUrl: string): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const chunks: Buffer[] = [];
      
      https.get(fileUrl, (response) => {
        response.on('data', (chunk) => {
          chunks.push(chunk);
        });
        
        response.on('end', () => {
          const buffer = Buffer.concat(chunks);
          resolve(buffer);
        });
        
        response.on('error', (error) => {
          reject(error);
        });
      }).on('error', (error) => {
        reject(error);
      });
    });
  }

  // Админские методы
  private async handleAdminBroadcast(adminChatId: number, message: string) {
    if (!message.trim()) {
      await this.bot.sendMessage(adminChatId, 
        'Использование: /admin_broadcast <сообщение>\n\nПример:\n/admin_broadcast 🔧 Бот временно на техническом обслуживании. Вернемся через час!');
      return;
    }

    const userCount = this.userIds.size;
    let successCount = 0;
    let failCount = 0;

    await this.bot.sendMessage(adminChatId, `📢 Начинаю рассылку сообщения ${userCount} пользователям...`);

    for (const userId of Array.from(this.userIds)) {
      try {
        await this.bot.sendMessage(userId, `📢 **Объявление администрации:**\n\n${message}`, 
          { parse_mode: 'Markdown' });
        successCount++;
        
        // Небольшая задержка между сообщениями
        await new Promise(resolve => setTimeout(resolve, 100));
      } catch (error) {
        console.error(`Failed to send broadcast to user ${userId}:`, error);
        failCount++;
      }
    }

    await this.bot.sendMessage(adminChatId, 
      `✅ Рассылка завершена!\n\n📊 Статистика:\n• Успешно: ${successCount}\n• Ошибок: ${failCount}\n• Всего пользователей: ${userCount}`);
  }

  private async handleAdminStats(adminChatId: number) {
    const totalUsers = this.userIds.size;
    const activeContexts = this.userContexts.size;
    
    const stats = `📊 **Статистика бота:**

👥 Всего пользователей: ${totalUsers}
💬 Активных диалогов: ${activeContexts}
🤖 Статус: Работает
⏰ Время работы: ${new Date().toLocaleString('ru-RU')}

📝 **Админские команды:**
/admin_broadcast <текст> - Рассылка всем
/admin_stats - Статистика
/admin_maintenance_on - Режим техобслуживания
/admin_maintenance_off - Отключить техобслуживание`;

    await this.bot.sendMessage(adminChatId, stats, { parse_mode: 'Markdown' });
  }

  private async handleMaintenanceMode(adminChatId: number, enabled: boolean) {
    const message = enabled 
      ? '🔧 **Технические работы**\n\n⚠️ Бот временно находится на техническом обслуживании.\n\nМы работаем над улучшением сервиса и скоро вернемся!\n\n📞 По срочным вопросам: +7 (4212) 31-63-68'
      : '✅ **Техническое обслуживание завершено**\n\nБот снова в строю! Спасибо за ожидание.\n\n🎵 Теперь вы можете искать концерты и получать всю необходимую информацию.';

    const userCount = this.userIds.size;
    let successCount = 0;

    await this.bot.sendMessage(adminChatId, 
      `${enabled ? '🔧' : '✅'} Отправляю уведомление о ${enabled ? 'начале' : 'завершении'} технических работ ${userCount} пользователям...`);

    for (const userId of Array.from(this.userIds)) {
      try {
        await this.bot.sendMessage(userId, message, { parse_mode: 'Markdown' });
        successCount++;
        await new Promise(resolve => setTimeout(resolve, 100));
      } catch (error) {
        console.error(`Failed to send maintenance message to user ${userId}:`, error);
      }
    }

    await this.bot.sendMessage(adminChatId, 
      `✅ Уведомление отправлено!\n\n📊 Отправлено: ${successCount}/${userCount}`);
  }
}

export const telegramBot = new PhilharmonicTelegramBot();