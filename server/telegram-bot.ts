import TelegramBot from 'node-telegram-bot-api';
import { storage } from './storage';
import { FAQ_RESPONSES, generateContactResponse } from './knowledge-base';
import type { Event } from '@shared/schema';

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

// Generate bot response
function generateBotResponse(query: string, results: Event[]): string {
  if (results.length === 0) {
    return `По запросу "${query}" мероприятий не найдено. Попробуйте поискать по другим критериям или свяжитесь с нашим оператором для получения более подробной информации.`;
  }
  
  const count = results.length;
  const eventWord = count === 1 ? 'мероприятие' : count < 5 ? 'мероприятия' : 'мероприятий';
  
  return `Найдено ${count} ${eventWord} по запросу "${query}":`;
}

const TELEGRAM_TOKEN = process.env.TELEGRAM_BOT_TOKEN || '';

export class PhilharmonicTelegramBot {
  private bot: TelegramBot;
  private isPolling = false;

  constructor() {
    console.log('Initializing Telegram bot...');
    this.bot = new TelegramBot(TELEGRAM_TOKEN, { 
      polling: true
    });
    
    // Добавляем обработчик для успешного запуска polling
    this.bot.on('polling_error', (error) => {
      console.error('Telegram polling error:', error);
    });

    this.setupHandlers();
    this.startBot();
    console.log('Telegram bot initialized with token:', TELEGRAM_TOKEN ? 'Token present' : 'No token');
  }

  private async startBot() {
    if (this.isPolling) {
      return;
    }

    try {
      await this.bot.startPolling();
      this.isPolling = true;
      console.log('Telegram bot polling started successfully');
    } catch (error) {
      console.error('Failed to start polling:', error);
    }
  }

  public async stopBot() {
    if (!this.isPolling) {
      return;
    }

    try {
      await this.bot.stopPolling();
      this.isPolling = false;
      console.log('Telegram bot polling stopped');
    } catch (error) {
      console.error('Error stopping bot:', error);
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
• Узнать контакты и адреса
• Получить информацию о билетах
• Связаться с оператором

Попробуйте написать "рок", "дискотека 90-х" или используйте команды ниже!`;

      const options = {
        reply_markup: {
          keyboard: [
            [{ text: '🎫 Билеты' }, { text: '📞 Контакты' }],
            [{ text: '🎵 Найти концерты' }, { text: '👤 Оператор' }],
            [{ text: '📍 Адрес' }, { text: '🕐 Время работы' }]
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

    // Обработка всех текстовых сообщений
    this.bot.on('message', async (msg) => {
      console.log('Received message:', msg.text, 'from user:', msg.from?.username || msg.from?.id);
      if (msg.text && !msg.text.startsWith('/')) {
        await this.handleTextMessage(msg);
      }
    });
  }

  private async handleTextMessage(msg: TelegramBot.Message) {
    const chatId = msg.chat.id;
    const userText = msg.text || '';

    try {
      // Обработка кнопок клавиатуры
      if (userText === '🎫 Билеты') {
        await this.handleBillets(chatId);
        return;
      }

      if (userText === '📞 Контакты') {
        await this.handleContacts(chatId);
        return;
      }

      if (userText === '👤 Оператор') {
        await this.handleOperator(chatId);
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
          'Напишите что ищете: жанр музыки, название группы или дату концерта.\n\nНапример: "рок", "дискотека 90-х", "классическая музыка"');
        return;
      }

      // Проверка FAQ
      const faqResponse = checkForFAQKeywords(userText);
      if (faqResponse) {
        await this.bot.sendMessage(chatId, faqResponse);
        return;
      }

      // Поиск событий
      const events = await storage.searchEvents(userText);
      const botResponse = generateBotResponse(userText, events);

      await this.bot.sendMessage(chatId, botResponse);

      // Отправка карточек событий
      if (events.length > 0) {
        for (const event of events) {
          await this.sendEventCard(chatId, event);
        }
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

  private async handleContacts(chatId: number) {
    await this.bot.sendMessage(chatId, FAQ_RESPONSES.контакты);
  }

  private async handleOperator(chatId: number) {
    await this.bot.sendMessage(chatId, generateContactResponse("оператор"), {
      parse_mode: 'Markdown'
    });
  }

  private async handleAddress(chatId: number) {
    await this.bot.sendMessage(chatId, FAQ_RESPONSES.адрес);
  }

  private async handleWorkingHours(chatId: number) {
    await this.bot.sendMessage(chatId, FAQ_RESPONSES.время);
  }

  private async sendEventCard(chatId: number, event: Event) {
    const eventCard = `🎵 ${event.title}
${event.artist ? `👤 ${event.artist}` : ''}
📅 ${event.date} в ${event.time}
📍 ${event.venue}
💰 ${event.priceRange}
${event.ageRestriction ? `🔞 ${event.ageRestriction}` : ''}

${event.description}

${event.ticketUrl ? `🎫 Купить билеты: ${event.ticketUrl}` : '📞 Билеты по телефону: +7 (4212) 32-29-81'}`;

    await this.bot.sendMessage(chatId, eventCard);
  }
}

export const telegramBot = new PhilharmonicTelegramBot();