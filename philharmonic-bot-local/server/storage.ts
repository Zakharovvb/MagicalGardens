import { events, messages, contacts, type Event, type InsertEvent, type Message, type InsertMessage, type Contact, type InsertContact } from "@shared/schema";
import { googleSheetsService } from "./google-sheets";

export interface IStorage {
  // Events
  getEvent(id: number): Promise<Event | undefined>;
  getAllEvents(): Promise<Event[]>;
  createEvent(event: InsertEvent): Promise<Event>;
  refreshEventsFromGoogleSheets(): Promise<void>;
  searchEvents(query: string, filters?: {
    genre?: string;
    venue?: string;
    priceMax?: number;
    date?: string;
    timeOfDay?: 'day' | 'evening' | 'morning';
    audienceType?: 'kids' | 'family' | 'adult';
    hall?: string;
  }): Promise<Event[]>;
  
  // Messages
  getMessage(id: number): Promise<Message | undefined>;
  getAllMessages(): Promise<Message[]>;
  createMessage(message: InsertMessage): Promise<Message>;
  
  // Contacts
  getContact(id: number): Promise<Contact | undefined>;
  createContact(contact: InsertContact): Promise<Contact>;
  getContactByEmail(email: string): Promise<Contact | undefined>;
}

export class MemStorage implements IStorage {
  private events: Map<number, Event>;
  private messages: Map<number, Message>;
  private contacts: Map<number, Contact>;
  private currentEventId: number;
  private currentMessageId: number;
  private currentContactId: number;

  constructor() {
    this.events = new Map();
    this.messages = new Map();
    this.contacts = new Map();
    this.currentEventId = 1;
    this.currentMessageId = 1;
    this.currentContactId = 1;
    
    // Initialize with Google Sheets data
    this.initializeEventsFromGoogleSheets();
  }

  private async initializeEventsFromGoogleSheets() {
    try {
      console.log('Initializing events from Google Sheets...');
      await this.refreshEventsFromGoogleSheets();
    } catch (error) {
      console.error('Failed to initialize events from Google Sheets:', error);
      console.log('Falling back to sample events...');
      this.initializeSampleEvents();
    }
  }

  private initializeSampleEvents() {
    const sampleEvents: InsertEvent[] = [
      {
        title: "Джазовый вечер с квартетом \"Северная звезда\"",
        artist: "Квартет \"Северная звезда\"",
        date: "2025-01-15",
        time: "19:00",
        venue: "Большой зал",
        description: "Вечер джазовых стандартов в исполнении лучших музыкантов города. Программа включает композиции Дюка Эллингтона и Майлза Дэвиса.",
        priceRange: "от 800 до 2500 руб.",
        ageRestriction: "12+",
        genre: "джаз",
        ticketUrl: "https://philharmonic-khv.ru/tickets/jazz-evening-1",
        featured: true,
      },
      {
        title: "Блюз и джаз вечер с Анной Морозовой",
        artist: "Анна Морозова",
        date: "2025-01-17",
        time: "20:00",
        venue: "Камерный зал",
        description: "Интимная атмосфера камерного зала и проникновенное исполнение блюзовых композиций известной джазовой певицы.",
        priceRange: "от 1200 до 3000 руб.",
        ageRestriction: "16+",
        genre: "джаз",
        ticketUrl: "https://philharmonic-khv.ru/tickets/blues-evening-1",
      },
      {
        title: "Симфонический концерт \"Времена года\"",
        artist: "Хабаровский симфонический оркестр",
        date: "2025-01-20",
        time: "19:00",
        venue: "Большой зал",
        description: "Классическая программа с произведениями Вивальди и Чайковского в исполнении симфонического оркестра.",
        priceRange: "от 600 до 2000 руб.",
        ageRestriction: "6+",
        genre: "классика",
        ticketUrl: "https://philharmonic-khv.ru/tickets/symphony-seasons",
      },
      {
        title: "Детский музыкальный спектакль \"Золушка\"",
        artist: "Детский театр музыки",
        date: "2025-01-22",
        time: "15:00",
        venue: "Малый зал",
        description: "Волшебная история о Золушке в музыкальном исполнении. Интерактивный спектакль для всей семьи.",
        priceRange: "от 400 до 800 руб.",
        ageRestriction: "3+",
        genre: "детские",
        ticketUrl: "https://philharmonic-khv.ru/tickets/cinderella",
      },
      {
        title: "Фольклорный ансамбль \"Русские традиции\"",
        artist: "Ансамбль \"Русские традиции\"",
        date: "2025-01-25",
        time: "18:30",
        venue: "Камерный зал",
        description: "Концерт русской народной музыки с традиционными инструментами и песнями разных регионов России.",
        priceRange: "от 500 до 1500 руб.",
        ageRestriction: "0+",
        genre: "фолк",
        ticketUrl: "https://philharmonic-khv.ru/tickets/folk-traditions",
      }
    ];

    sampleEvents.forEach(event => {
      this.createEvent(event);
    });
  }

  async refreshEventsFromGoogleSheets(): Promise<void> {
    try {
      console.log('Refreshing events from Google Sheets...');
      const sheetsEvents = await googleSheetsService.fetchEvents();
      
      // Clear existing events
      this.events.clear();
      this.currentEventId = 1;
      
      // Add events from Google Sheets
      sheetsEvents.forEach(event => {
        this.events.set(event.id, event);
        if (event.id >= this.currentEventId) {
          this.currentEventId = event.id + 1;
        }
      });
      
      console.log(`Successfully loaded ${sheetsEvents.length} events from Google Sheets`);
    } catch (error) {
      console.error('Error refreshing events from Google Sheets:', error);
      throw error;
    }
  }

  // Events
  async getEvent(id: number): Promise<Event | undefined> {
    return this.events.get(id);
  }

  async getAllEvents(): Promise<Event[]> {
    return Array.from(this.events.values());
  }

  async createEvent(insertEvent: InsertEvent): Promise<Event> {
    const id = this.currentEventId++;
    const event: Event = { 
      ...insertEvent, 
      id,
      imageUrl: insertEvent.imageUrl || null,
      featured: insertEvent.featured !== undefined ? insertEvent.featured : false
    };
    this.events.set(id, event);
    return event;
  }

  async searchEvents(query: string, filters?: {
    genre?: string;
    venue?: string;
    priceMax?: number;
    date?: string;
    timeOfDay?: 'day' | 'evening' | 'morning';
    audienceType?: 'kids' | 'family' | 'adult';
    hall?: string;
  }): Promise<Event[]> {

    const allEvents = Array.from(this.events.values());
    const queryLower = query.toLowerCase();
    
    return allEvents.filter(event => {
      // Отладка для поиска "рок"
      if (queryLower === 'рок') {
        console.log(`\nProcessing event: "${event.title}"`);
        console.log(`  Genre: "${event.genre}"`);
        console.log(`  Description: "${event.description}"`);
      }
      
      // Smart genre-based search
      const matchesQuery = !query || (() => {
        // Список музыкальных жанров для точного поиска
        const musicGenres = [
          'рок', 'джаз', 'блюз', 'классика', 'кроссовер', 'фолк', 'фольклор',
          'симфония', 'камерная', 'хор', 'вокал', 'инструментальная', 'оркестр',
          'металл', 'панк', 'альтернатива', 'гранж', 'хард', 'свинг', 'бибоп',
          'фьюжн', 'соул', 'фанк', 'латин', 'смут'
        ];
        
        // Проверяем, является ли запрос музыкальным жанром
        const isGenreQuery = musicGenres.some(genre => 
          queryLower === genre || queryLower.includes(genre)
        );
        
        if (isGenreQuery) {
          // Для жанровых запросов приоритет - точное совпадение в поле genre
          const genreExactMatch = event.genre.toLowerCase().includes(queryLower);
          
          // Для "камерная" музыка ищем также по содержанию описания
          const isChamberMusicQuery = queryLower === 'камерная' || queryLower === 'камерная музыка' || queryLower.includes('камерная');
          let chamberContentMatch = false;
          
          if (isChamberMusicQuery) {
            const chamberKeywords = [
              'трио', 'квартет', 'квинтет', 'секстет', 'септет', 'октет', 'нонет',
              'камерные произведения', 'камерные сочинения'
            ];
            
            // Исключаем "мужской квартет" и "фортепианный дуэт" - это не камерная музыка
            const excludedChamberPhrases = ['мужской квартет', 'мужского квартета', 'фортепианный дуэт'];
            
            chamberContentMatch = chamberKeywords.some(keyword => {
              const found = event.description.toLowerCase().includes(keyword);
              if (found) {
                // Проверяем, не исключенная ли это фраза
                const isExcluded = excludedChamberPhrases.some(phrase => 
                  event.description.toLowerCase().includes(phrase)
                );
                if (isExcluded) {
                  console.log(`Found chamber keyword "${keyword}" but excluded due to phrase in content match for "${event.title}"`);
                  return false;
                }
                console.log(`Chamber content match for "${event.title}" - found "${keyword}" in description`);
                return true;
              }
              return false;
            });
            
            // Также проверяем место проведения для камерной музыки
            const hasChamberVenue = event.venue.toLowerCase().includes('фойе 2 этаж') || 
                                   event.venue.toLowerCase().includes('фойе') ||
                                   event.venue.toLowerCase().includes('2 этаж');
            
            if (hasChamberVenue) {
              console.log(`Chamber venue match for "${event.title}" - venue: "${event.venue}"`);
              chamberContentMatch = true;
            }
          }
          
          if (genreExactMatch || chamberContentMatch) {
            console.log(`Match for "${event.title}" - genre: ${genreExactMatch}, content: ${chamberContentMatch}`);
            
            // Для "рок" применяем строгую фильтрацию даже при совпадении жанра
            if (queryLower === 'рок') {
              // Черный список для исключения
              const excludePatterns = [
                'спектакль', 'сказка', 'детские', 'детский', 'рассказы', 'литературн',
                'камерная', 'классическая', 'академическая', 'фольклор', 'народная',
                'хоровая', 'вокальная', 'инструментальная', 'симфоническая',
                'маугли', 'детская', 'сказочн', 'малыш', 'ребенок', 'неоклассика',
                'барокко', 'романс', 'вальс', 'полька', 'марш', 'серенада',
                'квартет', 'трио', 'соната', 'концерт для', 'симфония',
                'глория'
              ];
              
              const hasExcludedContent = excludePatterns.some(pattern => 
                event.title.toLowerCase().includes(pattern) ||
                event.description.toLowerCase().includes(pattern) ||
                event.genre.toLowerCase().includes(pattern)
              );
              
              if (hasExcludedContent) {
                console.log(`Excluded genre match "${event.title}" - contains excluded pattern`);
                return false;
              }
            }
            
            // Для "камерная" или "камерная музыка" требуем наличие камерных составов ТОЛЬКО в описании или место проведения "фойе 2 этаж"
            if (queryLower === 'камерная' || queryLower === 'камерная музыка' || queryLower.includes('камерная')) {
              const chamberKeywords = [
                'трио', 'квартет', 'квинтет', 'секстет', 'септет', 'октет', 'нонет',
                'камерные произведения', 'камерные сочинения'
              ];
              
              // Исключаем "мужской квартет" и "фортепианный дуэт" - это не камерная музыка
              const excludedChamberPhrases = ['мужской квартет', 'мужского квартета', 'фортепианный дуэт'];
              
              // Проверяем ТОЛЬКО описание события на наличие камерных составов
              const hasChamberContent = chamberKeywords.some(keyword => {
                const found = event.description.toLowerCase().includes(keyword);
                if (found) {
                  // Проверяем, не исключенная ли это фраза
                  const isExcluded = excludedChamberPhrases.some(phrase => 
                    event.description.toLowerCase().includes(phrase)
                  );
                  if (isExcluded) {
                    console.log(`Found chamber keyword "${keyword}" but excluded due to phrase "${excludedChamberPhrases.find(p => event.description.toLowerCase().includes(p))}" in "${event.title}"`);
                    return false;
                  }
                  console.log(`Found chamber keyword "${keyword}" in description of "${event.title}"`);
                }
                return found;
              });
              
              // Проверяем место проведения - фойе 2 этаж также указывает на камерную музыку
              const hasChamberVenue = event.venue.toLowerCase().includes('фойе 2 этаж') || 
                                     event.venue.toLowerCase().includes('фойе') ||
                                     event.venue.toLowerCase().includes('2 этаж');
              
              console.log(`DEBUG: Event "${event.title}" - hasChamberContent: ${hasChamberContent}, hasChamberVenue: ${hasChamberVenue}`);
              
              if (!hasChamberContent && !hasChamberVenue) {
                console.log(`❌ Excluded event "${event.title}" - no chamber music keywords in description or venue found`);
                return false;
              }
              
              console.log(`✅ Chamber music event "${event.title}" passed filtering - has content: ${hasChamberContent}, has venue: ${hasChamberVenue}`);
            }
            
            return true;
          }
          
          // Для коротких жанровых запросов ищем как отдельное слово
          if (queryLower.length <= 4) {
            const titleWords = event.title.toLowerCase().split(/[\s\-\/\.,:;()«»\[\]!?]+/).filter(word => word.length > 0);
            const descriptionWords = event.description.toLowerCase().split(/[\s\-\/\.,:;()«»\[\]!?]+/).filter(word => word.length > 0);
            
            // Проверяем точное совпадение слов, не подстрок
            const titleWordMatch = titleWords.some(word => word === queryLower);
            const descriptionWordMatch = descriptionWords.some(word => word === queryLower);
            
            // Для "рок" используем строгую белый список логику
            if (queryLower === 'рок') {
              // Белый список - только события, которые точно относятся к року
              const rockKeywords = [
                'рок', 'rock', 'битлз', 'beatles', 'queen', 'металл', 'metal',
                'панк', 'punk', 'гранж', 'grunge', 'хард', 'hard', 'альтернатива',
                'рок-музыка', 'рок-концерт', 'рок-группа', 'рок-хиты'
              ];
              
              // Черный список - события, которые точно НЕ относятся к року
              const excludePatterns = [
                'спектакль', 'сказка', 'детские', 'детский', 'рассказы', 'литературн',
                'камерная', 'классическая', 'академическая', 'фольклор', 'народная',
                'хоровая', 'вокальная', 'инструментальная', 'симфоническая',
                'маугли', 'детская', 'сказочн', 'малыш', 'ребенок', 'неоклассика',
                'барокко', 'романс', 'вальс', 'полька', 'марш', 'серенада',
                'квартет', 'трио', 'соната', 'концерт для', 'симфония',
                'опера', 'балет', 'оперетта', 'мюзикл', 'театр', 'глория'
              ];
              
              // Сначала проверяем черный список
              const hasExcludedContent = excludePatterns.some(pattern => 
                event.title.toLowerCase().includes(pattern) ||
                event.description.toLowerCase().includes(pattern) ||
                event.genre.toLowerCase().includes(pattern)
              );
              
              if (hasExcludedContent) {
                const excludedPattern = excludePatterns.find(p => 
                  event.title.toLowerCase().includes(p) || 
                  event.description.toLowerCase().includes(p) || 
                  event.genre.toLowerCase().includes(p)
                );
                console.log(`Excluded event "${event.title}" - contains: ${excludedPattern}`);
                return false;
              }
              
              // Затем проверяем белый список
              const hasRockContent = rockKeywords.some(keyword => 
                event.title.toLowerCase().includes(keyword) ||
                event.description.toLowerCase().includes(keyword) ||
                event.genre.toLowerCase().includes(keyword)
              );
              
              if (hasRockContent) {
                const rockKeyword = rockKeywords.find(k => 
                  event.title.toLowerCase().includes(k) || 
                  event.description.toLowerCase().includes(k) || 
                  event.genre.toLowerCase().includes(k)
                );
                console.log(`Included event "${event.title}" - contains rock keyword: ${rockKeyword}`);
                return true;
              }
              
              console.log(`Excluded event "${event.title}" - no rock keywords found`);
              return false;
            }
            
            return titleWordMatch || descriptionWordMatch;
          }
          
          // Для длинных жанровых запросов обычный поиск
          return event.title.toLowerCase().includes(queryLower) ||
                 event.description.toLowerCase().includes(queryLower);
        } else {
          // Для запросов камерной музыки ищем также в событиях с любым жанром
          const isChamberMusicQuery = queryLower === 'камерная' || queryLower === 'камерная музыка' || queryLower.includes('камерная');
          
          if (isChamberMusicQuery) {
            const chamberKeywords = [
              'трио', 'квартет', 'квинтет', 'секстет', 'септет', 'октет', 'нонет',
              'камерные произведения', 'камерные сочинения'
            ];
            
            // Исключаем "мужской квартет" и "фортепианный дуэт" - это не камерная музыка
            const excludedChamberPhrases = ['мужской квартет', 'мужского квартета', 'фортепианный дуэт'];
            
            const hasChamberContent = chamberKeywords.some(keyword => {
              const found = event.description.toLowerCase().includes(keyword);
              if (found) {
                // Проверяем, не исключенная ли это фраза
                const isExcluded = excludedChamberPhrases.some(phrase => 
                  event.description.toLowerCase().includes(phrase)
                );
                if (isExcluded) {
                  console.log(`Found chamber keyword "${keyword}" but excluded due to phrase in general search for "${event.title}"`);
                  return false;
                }
                console.log(`General chamber content match for "${event.title}" - found "${keyword}" in description`);
                return true;
              }
              return false;
            });
            
            // Также проверяем место проведения для камерной музыки
            const hasChamberVenue = event.venue.toLowerCase().includes('фойе 2 этаж') || 
                                   event.venue.toLowerCase().includes('фойе') ||
                                   event.venue.toLowerCase().includes('2 этаж');
            
            if (hasChamberVenue) {
              console.log(`General chamber venue match for "${event.title}" - venue: "${event.venue}"`);
            }
            
            // Если найдены камерные составы в описании или место проведения - показываем событие
            if (hasChamberContent || hasChamberVenue) {
              console.log(`✅ General chamber music match for "${event.title}" - content: ${hasChamberContent}, venue: ${hasChamberVenue}`);
              return true;
            }
          }
          
          // Для остальных запросов обычный поиск
          return event.title.toLowerCase().includes(queryLower) ||
                 event.artist.toLowerCase().includes(queryLower) ||
                 event.description.toLowerCase().includes(queryLower) ||
                 event.genre.toLowerCase().includes(queryLower);
        }
      })();
      
      // Genre filter
      const matchesGenre = !filters?.genre || 
        event.genre.toLowerCase().includes(filters.genre.toLowerCase());
      
      // Venue filter
      const matchesVenue = !filters?.venue || 
        event.venue.toLowerCase().includes(filters.venue.toLowerCase());
      
      // Date filter (now supports multiple dates separated by |)
      const matchesDate = !filters?.date || (() => {
        // Проверяем, что у события есть дата
        if (!event.date || typeof event.date !== 'string') {
          return false;
        }
        
        // Функция для парсинга русских дат вида "2 июля 2025" или "03 июля 2025"
        const parseRussianDate = (dateStr: string): string | null => {
          const months: { [key: string]: string } = {
            'января': '01', 'февраля': '02', 'марта': '03', 'апреля': '04',
            'мая': '05', 'июня': '06', 'июля': '07', 'августа': '08',
            'сентября': '09', 'октября': '10', 'ноября': '11', 'декабря': '12'
          };
          
          const parts = dateStr.toLowerCase().trim().split(' ');
          if (parts.length >= 2) {
            const day = parts[0].replace(/\D/g, ''); // Убираем все нецифровые символы
            const month = months[parts[1]];
            if (day && month) {
              return `${day.padStart(2, '0')}.${month}`;
            }
          }
          return null;
        };
        
        const eventDateFormatted = parseRussianDate(event.date);
        if (!eventDateFormatted) {
          return false;
        }
        
        if (filters.date.includes('|')) {
          const dates = filters.date.split('|');
          return dates.some(date => eventDateFormatted === date);
        } else {
          return eventDateFormatted === filters.date;
        }
      })();
      
      // Time of day filter
      const matchesTimeOfDay = !filters?.timeOfDay || (() => {
        if (!event.time || typeof event.time !== 'string') {
          return true; // Если времени нет, пропускаем фильтр
        }
        const timeParts = event.time.split(':');
        if (timeParts.length === 0 || !timeParts[0]) {
          return true;
        }
        const eventTime = parseInt(timeParts[0]);
        if (isNaN(eventTime)) {
          return true;
        }
        
        if (filters.timeOfDay === 'morning') {
          return eventTime >= 8 && eventTime < 12; // 08:00 - 11:59
        } else if (filters.timeOfDay === 'day') {
          return eventTime >= 12 && eventTime < 17; // 12:00 - 16:59
        } else if (filters.timeOfDay === 'evening') {
          return eventTime >= 17 && eventTime <= 23; // 17:00 - 23:00
        }
        return true;
      })();
      
      // Audience type filter
      const matchesAudienceType = !filters?.audienceType || (() => {
        const title = event.title.toLowerCase();
        const genre = event.genre.toLowerCase();
        const description = event.description.toLowerCase();
        const ageRestriction = event.ageRestriction?.toLowerCase() || '';
        
        if (filters.audienceType === 'kids') {
          return genre.includes('детск') || 
                 title.includes('детск') || 
                 description.includes('детск') ||
                 ageRestriction.includes('0+') ||
                 ageRestriction.includes('3+') ||
                 ageRestriction.includes('6+');
        } else if (filters.audienceType === 'family') {
          return !ageRestriction.includes('18+') && 
                 !ageRestriction.includes('21+') &&
                 (ageRestriction.includes('0+') || 
                  ageRestriction.includes('6+') || 
                  ageRestriction.includes('12+') ||
                  title.includes('семейн') ||
                  description.includes('семейн'));
        }
        return true;
      })();
      
      // Price filter (basic implementation)
      const matchesPrice = !filters?.priceMax || true; // Simplified for now
      
      // Hall filter
      const matchesHall = !filters?.hall || 
        event.venue.toLowerCase().includes(filters.hall.toLowerCase());
      
      return matchesQuery && matchesGenre && matchesVenue && matchesDate && matchesTimeOfDay && matchesAudienceType && matchesPrice && matchesHall;
    });
  }

  // Messages
  async getMessage(id: number): Promise<Message | undefined> {
    return this.messages.get(id);
  }

  async getAllMessages(): Promise<Message[]> {
    return Array.from(this.messages.values());
  }

  async createMessage(insertMessage: InsertMessage): Promise<Message> {
    const id = this.currentMessageId++;
    const message: Message = { 
      ...insertMessage, 
      id, 
      timestamp: new Date() 
    };
    this.messages.set(id, message);
    return message;
  }

  // Contacts
  async getContact(id: number): Promise<Contact | undefined> {
    return this.contacts.get(id);
  }

  async createContact(insertContact: InsertContact): Promise<Contact> {
    const id = this.currentContactId++;
    const contact: Contact = { 
      ...insertContact, 
      id, 
      phone: insertContact.phone || null,
      subscribed: insertContact.subscribed !== undefined ? insertContact.subscribed : true,
      createdAt: new Date() 
    };
    this.contacts.set(id, contact);
    return contact;
  }

  async getContactByEmail(email: string): Promise<Contact | undefined> {
    return Array.from(this.contacts.values()).find(
      (contact) => contact.email === email
    );
  }
}

export const storage = new MemStorage();
