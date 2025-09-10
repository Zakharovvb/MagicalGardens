// Загрузка переменных окружения в начале файла
import * as dotenv from 'dotenv';
dotenv.config();

import TelegramBot from 'node-telegram-bot-api';
import { storage } from './storage';
import { FAQ_RESPONSES, generateContactResponse, findBestResponse } from './knowledge-base';
import { googleSheetsService } from './google-sheets';
import { voiceHandler } from './voice-handler';
import { openRouterService } from './openrouter-service';
import { statsService } from './stats-service';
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
    timeOfDay?: 'day' | 'evening' | 'morning';
    audienceType?: 'kids' | 'family' | 'adult';
    hall?: string;
  };
} {
  let normalizedQuery = query.toLowerCase();
  
  // Предварительная обработка для объединения составных слов
  normalizedQuery = normalizedQuery.replace(/после\s+завтра/gi, 'послезавтра');
  normalizedQuery = normalizedQuery.replace(/на\s+выходные/gi, 'выходные');
  normalizedQuery = normalizedQuery.replace(/на\s+выходных/gi, 'выходные');
  normalizedQuery = normalizedQuery.replace(/в\s+выходные/gi, 'выходные');
  
  const keywords: string[] = [];
  const filters: any = {};



  // Расширенная календарная логика
  const getExtendedDates = () => {
    const now = new Date();
    const formatDate = (date: Date) => {
      const day = String(date.getDate()).padStart(2, '0');
      const month = String(date.getMonth() + 1).padStart(2, '0');
      return `${day}.${month}`;
    };
    
    const result = {
      today: formatDate(now),
      tomorrow: formatDate(new Date(now.getTime() + 24 * 60 * 60 * 1000)),
      dayAfterTomorrow: formatDate(new Date(now.getTime() + 2 * 24 * 60 * 60 * 1000)),
      weekdays: [] as string[],
      weekend: [] as string[],
      thisWeek: [] as string[],
      nextWeek: [] as string[]
    };
    
    // Определяем все дни текущей недели
    const currentDay = now.getDay(); // 0=воскресенье, 1=понедельник...
    const startOfWeek = new Date(now);
    // Корректировка для русского календаря (понедельник - первый день недели)
    const mondayOffset = currentDay === 0 ? -6 : 1 - currentDay;
    startOfWeek.setDate(now.getDate() + mondayOffset); // Понедельник текущей недели
    
    // Дни текущей недели
    for (let i = 0; i < 7; i++) {
      const day = new Date(startOfWeek);
      day.setDate(startOfWeek.getDate() + i);
      const formatted = formatDate(day);
      result.thisWeek.push(formatted);
      
      // Выходные (суббота=5, воскресенье=6 в нашей неделе пн-вс)
      if (i === 5 || i === 6) {
        result.weekend.push(formatted);
      } else {
        result.weekdays.push(formatted);
      }
    }
    
    // Дни следующей недели
    for (let i = 7; i < 14; i++) {
      const day = new Date(startOfWeek);
      day.setDate(startOfWeek.getDate() + i);
      result.nextWeek.push(formatDate(day));
    }
    
    // Определяем выходные дни текущей недели (суббота и воскресенье)
    result.weekend = [result.thisWeek[5], result.thisWeek[6]]; // Суббота и воскресенье текущей недели
    
    return result;
  };

  const extendedDates = getExtendedDates();
  const matchedDates: string[] = [];

  // Обработка основных временных запросов
  if (normalizedQuery.includes('сегодня')) {
    matchedDates.push(extendedDates.today);
  }
  
  if (normalizedQuery.includes('завтра') && !normalizedQuery.includes('послезавтра')) {
    matchedDates.push(extendedDates.tomorrow);
  }
  
  if (normalizedQuery.includes('послезавтра')) {
    matchedDates.push(extendedDates.dayAfterTomorrow);
  }
  
  // Выходные дни
  if (normalizedQuery.includes('выходные') || normalizedQuery.includes('выходных') || 
      normalizedQuery.includes('ближайшие выходные') || normalizedQuery.includes('ближайший выходной') ||
      normalizedQuery.includes('выходной')) {
    matchedDates.push(...extendedDates.weekend);
  }
  
  // Будни
  if (normalizedQuery.includes('будни') || normalizedQuery.includes('будний') || 
      normalizedQuery.includes('рабочие дни') || normalizedQuery.includes('рабочий день')) {
    matchedDates.push(...extendedDates.weekdays);
  }
  
  // Конкретные дни недели
  if (normalizedQuery.includes('понедельник') || normalizedQuery.includes('пн')) {
    matchedDates.push(extendedDates.thisWeek[0]);
  }
  if (normalizedQuery.includes('вторник') || normalizedQuery.includes('вт')) {
    matchedDates.push(extendedDates.thisWeek[1]);
  }
  if (normalizedQuery.includes('среда') || normalizedQuery.includes('среду') || normalizedQuery.includes('ср')) {
    matchedDates.push(extendedDates.thisWeek[2]);
  }
  if (normalizedQuery.includes('четверг') || normalizedQuery.includes('чт')) {
    matchedDates.push(extendedDates.thisWeek[3]);
  }
  if (normalizedQuery.includes('пятница') || normalizedQuery.includes('пятницу') || normalizedQuery.includes('пт')) {
    matchedDates.push(extendedDates.thisWeek[4]);
  }
  if (normalizedQuery.includes('суббота') || normalizedQuery.includes('субботу') || normalizedQuery.includes('сб')) {
    matchedDates.push(extendedDates.thisWeek[5]);
  }
  if (normalizedQuery.includes('воскресенье') || normalizedQuery.includes('воскресенья') || normalizedQuery.includes('вс')) {
    matchedDates.push(extendedDates.thisWeek[6]);
  }
  
  // Недельные периоды
  if (normalizedQuery.includes('на этой неделе') || normalizedQuery.includes('текущая неделя')) {
    matchedDates.push(...extendedDates.thisWeek);
  }
  
  if (normalizedQuery.includes('на следующей неделе') || normalizedQuery.includes('следующая неделя')) {
    matchedDates.push(...extendedDates.nextWeek);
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
  if (normalizedQuery.includes('утром') || normalizedQuery.includes('утренний') || normalizedQuery.includes('утренние')) {
    filters.timeOfDay = 'morning';
  } else if (normalizedQuery.includes('днем') || normalizedQuery.includes('дневной') || normalizedQuery.includes('дневные')) {
    filters.timeOfDay = 'day';
  } else if (normalizedQuery.includes('вечером') || normalizedQuery.includes('вечерний') || normalizedQuery.includes('вечерние')) {
    filters.timeOfDay = 'evening';
  }
  
  // Hall/venue filters
  if (normalizedQuery.includes('большой зал') || normalizedQuery.includes('большом зале')) {
    filters.hall = 'Большой зал';
  } else if (normalizedQuery.includes('малый зал') || normalizedQuery.includes('малом зале') || 
             normalizedQuery.includes('камерный зал') || normalizedQuery.includes('камерном зале')) {
    filters.hall = 'Малый зал';
  }
  
  // Price filters
  const priceMatch = normalizedQuery.match(/до\s*(\d+)/);
  if (priceMatch) {
    filters.priceMax = parseInt(priceMatch[1]);
  }
  if (normalizedQuery.includes('бесплатн') || normalizedQuery.includes('бесплатно')) {
    filters.priceMax = 0;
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

  // Обработка новых типов запросов
  
  // Определение времени суток
  const timeKeywords = {
    'сейчас': 'now',
    'ночные': 'night',
    'ночью': 'night',
    'ночной': 'night'
  };

  Object.entries(timeKeywords).forEach(([key, value]) => {
    if (normalizedQuery.includes(key)) {
      if (value === 'now') {
        // Для "сейчас" используем текущую дату
        filters.date = extendedDates.today;
      } else if (value === 'night') {
        filters.timeOfDay = 'evening'; // Ночные концерты обычно вечерние
      }
    }
  });

  // Обработка широких временных запросов
  if (normalizedQuery.includes('этой неделе') || normalizedQuery.includes('на неделе') || 
      normalizedQuery.includes('ближайшую неделю') || normalizedQuery.includes('ближайшей неделе') ||
      normalizedQuery.includes('ближайшие концерты') || normalizedQuery.includes('ближайшие мероприятия')) {
    // Для широких запросов убираем все фильтры и ищем все события
    keywords.length = 0; // Очищаем ключевые слова
    filters.date = undefined;
    filters.genre = undefined;
    filters.timeOfDay = undefined;
    // Добавляем общий поисковый термин, который найдет все события
    keywords.push('концерт');
  }

  // Обработка пространственных запросов
  const locationKeywords = [
    'где', 'рядом', 'близко', 'ближайший', 'центр', 'центре',
    'улице', 'парк', 'парках', 'хабаровск', 'хабаровске'
  ];

  const hasLocationQuery = locationKeywords.some(keyword => 
    normalizedQuery.includes(keyword)
  );

  // Обработка запросов о цене
  if (normalizedQuery.includes('бесплатн')) {
    filters.priceMax = 0;
  }

  // Обработка запросов "куда сходить"
  if (normalizedQuery.includes('куда сходить')) {
    // Добавляем дополнительные ключевые слова для лучшего поиска
    keywords.push('рекомендуем', 'популярные');
  }

  // Обработка запросов "во сколько"
  if (normalizedQuery.includes('во сколько')) {
    // Этот запрос требует показа времени, но не влияет на фильтрацию
    // Оставляем как есть для поиска
  }

  // Обработка запросов "афиша"
  if (normalizedQuery.includes('афиша')) {
    // Афиша - это все события, не добавляем дополнительных фильтров
    // Но можем добавить приоритет к популярным событиям
  }

  // Обработка приоритетных слов: спектакль, сказка, месяцы
  const priorityKeywords = {
    'спектакль': 'спектакль',
    'спектакли': 'спектакль',
    'спектаклей': 'спектакль',
    'спектакля': 'спектакль',
    'спектаклю': 'спектакль',
    'спектакле': 'спектакль',
    'спектаклём': 'спектакль',
    'спектаклями': 'спектакль',
    'спектаклях': 'спектакль',
    'спектаклям': 'спектакль',
    'сказка': 'сказка',
    'сказки': 'сказка',
    'сказок': 'сказка',
    'сказке': 'сказка',
    'сказку': 'сказка',
    'сказкой': 'сказка',
    'сказкою': 'сказка',
    'сказкам': 'сказка',
    'сказками': 'сказка',
    'сказках': 'сказка',
    'театр': 'театр',
    'театра': 'театр',
    'театру': 'театр',
    'театром': 'театр',
    'театре': 'театр',
    'театры': 'театр',
    'театров': 'театр',
    'театрам': 'театр',
    'театрами': 'театр',
    'театрах': 'театр',
    'геликон': 'геликон',
    'геликона': 'геликон',
    'геликону': 'геликон',
    'геликоном': 'геликон',
    'геликоне': 'геликон'
  };

  // Месяцы как приоритетные слова
  const monthPriorities = {
    'январь': 'январь',
    'января': 'январь',
    'февраль': 'февраль',
    'февраля': 'февраль',
    'март': 'март',
    'марта': 'март',
    'апрель': 'апрель',
    'апреля': 'апрель',
    'май': 'май',
    'мая': 'май',
    'июнь': 'июнь',
    'июня': 'июнь',
    'июль': 'июль',
    'июля': 'июль',
    'август': 'август',
    'августа': 'август',
    'сентябрь': 'сентябрь',
    'сентября': 'сентябрь',
    'октябрь': 'октябрь',
    'октября': 'октябрь',
    'ноябрь': 'ноябрь',
    'ноября': 'ноябрь',
    'декабрь': 'декабрь',
    'декабря': 'декабрь'
  };

  // Проверяем приоритетные слова
  let hasPriorityKeyword = false;
  let priorityType = '';
  
  Object.keys(priorityKeywords).forEach(keyword => {
    if (normalizedQuery.includes(keyword)) {
      hasPriorityKeyword = true;
      priorityType = priorityKeywords[keyword];
      keywords.push(priorityType);
    }
  });

  Object.keys(monthPriorities).forEach(month => {
    if (normalizedQuery.includes(month)) {
      hasPriorityKeyword = true;
      priorityType = monthPriorities[month];
      keywords.push(priorityType);
    }
  });

  // Если есть приоритетные слова, модифицируем поиск
  if (hasPriorityKeyword) {
    // Сохраняем только приоритетные ключевые слова
    const priorityWords = keywords.filter(keyword => 
      Object.values(priorityKeywords).includes(keyword) || 
      Object.values(monthPriorities).includes(keyword)
    );
    keywords.length = 0;
    keywords.push(...priorityWords);
    
    // Для театральных запросов используем широкий поиск
    if (priorityWords.includes('спектакль') || priorityWords.includes('сказка') || priorityWords.includes('театр') || priorityWords.includes('геликон')) {
      // Очищаем ключевые слова для широкого поиска
      keywords.length = 0;
      // Добавляем флаг для фильтрации результатов
      console.log('Theatre query detected - will filter results in search logic');
    }
  }

  // Добавляем обработку праздников
  const holidays = [
    'новый год', 'рождество', '23 февраля', '8 марта', '1 мая', '9 мая',
    'день россии', '4 ноября', 'день народного единства'
  ];
  
  holidays.forEach(holiday => {
    if (normalizedQuery.includes(holiday)) {
      // Для праздников добавляем расширенный поиск по датам
      keywords.push(holiday.split(' ')[0]); // Добавляем ключевое слово
    }
  });

  // Extract remaining keywords
  const excludeWords = [
    'сегодня', 'завтра', 'послезавтра', 'выходные', 'выходной', 'выходных',
    'понедельник', 'вторник', 'среда', 'среду', 'четверг', 'пятница', 'пятницу',
    'суббота', 'субботу', 'воскресенье', 'воскресенья', 'будни', 'будний',
    'пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс',
    'днем', 'вечером', 'дневной', 'вечерний', 'утром', 'утренний', 'утренние', 'дневные', 'вечерние', 'сейчас',
    'детям', 'детский', 'детские', 'концерт', 'концерты', 'концерте', 'концертов', 'концертах',
    'после', 'перед', 'через', 'на', 'в', 'с', 'по', 'от', 'до', 'для',
    'билет', 'билеты', 'билетов', 'мероприятие', 'мероприятия', 'мероприятий',
    'января', 'февраля', 'марта', 'апреля', 'мая', 'июня',
    'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря',
    'где', 'рядом', 'близко', 'ближайший', 'ближайшие', 'центр', 'центре',
    'улице', 'парк', 'парках', 'хабаровск', 'хабаровске',
    'бесплатн', 'бесплатные', 'куда', 'сходить', 'сколько',
    'большой', 'малый', 'камерный', 'зал', 'зале', 'большом', 'малом', 'камерном', 'рублей', 'руб',
    'афиша', 'спектакль', 'спектакли', 'театр', 'ночные',
    'ночью', 'ночной', 'этой', 'неделе', 'какие', 'во',
    'рабочие', 'рабочий', 'день', 'дни', 'текущая', 'следующая',
    'новый', 'год', 'рождество', 'февраля', 'марта', 'мая',
    'народного', 'единства', 'россии'
  ];
  
  const words = normalizedQuery.split(/\s+/);
  words.forEach(word => {
    if (word.length > 2 && 
        !excludeWords.includes(word) &&
        !word.match(/^\d+$/)) {
      keywords.push(word);
    }
  });

  // Удаляем дубликаты из ключевых слов
  const uniqueKeywords = [...new Set(keywords)];
  
  return { keywords: uniqueKeywords, filters };
}

// Generate bot response
function generateBotResponse(query: string, results: Event[]): string {
  const queryLower = query.toLowerCase();
  
  if (results.length === 0) {
    // Специальные сообщения для разных типов запросов
    
    // Временные запросы
    if (queryLower.includes('сегодня') || queryLower.includes('сейчас')) {
      return `На сегодня мероприятий не найдено. Попробуйте поискать на завтра или выходные, либо используйте кнопки для поиска по категориям.`;
    }
    
    if (queryLower.includes('завтра')) {
      return `На завтра мероприятий не найдено. Попробуйте поискать на выходные или на следующую неделю.`;
    }
    
    if (queryLower.includes('выходные')) {
      return `На выходные мероприятий не найдено. Попробуйте поискать на следующую неделю или воспользуйтесь кнопками для поиска по категориям.`;
    }
    
    // Пространственные запросы
    if (queryLower.includes('где') || queryLower.includes('рядом') || queryLower.includes('центр')) {
      return `Все концерты Хабаровской краевой филармонии проходят в здании филармонии по адресу: ул. Шевченко, 7, Хабаровск. Попробуйте поискать по дате или жанру.`;
    }
    
    // Запросы о времени
    if (queryLower.includes('во сколько') || queryLower.includes('время')) {
      return `Время начала мероприятий указано в описании каждого события. Попробуйте поискать конкретное мероприятие.`;
    }
    
    // Ценовые запросы
    if (queryLower.includes('бесплатн')) {
      return `Бесплатных мероприятий на данный момент нет. Все концерты филармонии платные. Цены указаны в описании каждого события.`;
    }
    
    // Запросы о спектаклях
    if (queryLower.includes('спектакль') || queryLower.includes('театр')) {
      return `Спектаклей в филармонии не найдено. Мы специализируемся на музыкальных концертах. Попробуйте поискать концерты или воспользуйтесь кнопками выбора категорий.`;
    }
    
    // Запросы "куда сходить"
    if (queryLower.includes('куда сходить')) {
      return `Рекомендуем посетить наши популярные концерты! Воспользуйтесь кнопками для поиска по категориям или поищите по дате.`;
    }
    
    // Запросы афиши
    if (queryLower.includes('афиша')) {
      return `Афиша на указанный период пуста. Попробуйте поискать на другую дату или воспользуйтесь кнопками для просмотра всех категорий.`;
    }
    
    // Специальная обработка для музыкальных жанров
    const genreQueries = ['рок', 'роковая', 'джаз', 'джазовая', 'блюз', 'поп', 'популярная', 'электронная', 'танцевальная', 'дискотека', 'классика', 'классическая', 'камерная', 'хоровая', 'вокальная', 'инструментальная'];
    const isGenreQuery = genreQueries.some(genre => queryLower.includes(genre));
    
    if (isGenreQuery) {
      return `По запросу "${query}" мероприятий не найдено. 
      
В данный момент в репертуаре филармонии представлены:
🎸 Рок-музыка
🎼 Классическая музыка  
🎵 Кроссовер
🎭 Камерная музыка
🎪 Детские программы
🏛️ Пушкинская карта

Попробуйте написать или сказать один из этих жанров, либо свяжитесь с нашим оператором для получения дополнительной информации.`;
    }
    
    return `По запросу "${query}" мероприятий не найдено. Попробуйте написать или сказать другие критерии поиска, либо свяжитесь с нашим оператором для получения более подробной информации.`;
  }
  
  const count = results.length;
  const eventWord = count === 1 ? 'мероприятие' : count < 5 ? 'мероприятия' : 'мероприятий';
  
  // Специальные сообщения для успешного поиска
  if (queryLower.includes('сегодня') || queryLower.includes('сейчас')) {
    return `На сегодня найдено ${count} ${eventWord}:`;
  }
  
  if (queryLower.includes('завтра')) {
    return `На завтра найдено ${count} ${eventWord}:`;
  }
  
  if (queryLower.includes('выходные')) {
    return `На выходные найдено ${count} ${eventWord}:`;
  }
  
  if (queryLower.includes('вечером') || queryLower.includes('ночн')) {
    return `Вечерних мероприятий найдено ${count} ${eventWord}:`;
  }
  
  if (queryLower.includes('детей') || queryLower.includes('детск')) {
    return `Детских мероприятий найдено ${count} ${eventWord}:`;
  }
  
  if (queryLower.includes('афиша')) {
    return `В афише ${count} ${eventWord}:`;
  }
  
  return `Найдено ${count} ${eventWord} по запросу "${query}":`;
}

const TELEGRAM_TOKEN = process.env.TELEGRAM_BOT_TOKEN || '';

interface UserContext {
  lastQuery?: string;
  lastQueryType?: 'general' | 'pushkin' | 'children';
  lastResults?: Event[];
  awaitingRefinement?: {
    stage: 'month' | 'genre';
    originalQuery: string;
    events: Event[];
  };
  musicQuestions?: {
    count: number;
    used: number;
    isActive: boolean;
  };
}

// Список администраторов (укажите ваш Telegram ID)
const ADMIN_IDS = [459915410, 5792078184]; // Zakhvb, zakharov0073

export class PhilharmonicTelegramBot {
  private bot: TelegramBot | null = null;
  private isPolling = false;
  private userContexts: Map<number, UserContext> = new Map();
  private userIds: Set<number> = new Set(); // Хранение ID всех пользователей
  private retryAttempts = 0; // Счетчик попыток переподключения

  constructor() {
    console.log('Initializing Telegram bot...');
    console.log('DISABLE_LOCAL_BOT environment variable:', process.env.DISABLE_LOCAL_BOT);
    
    // Проверка на отключение локального бота
    if (process.env.DISABLE_LOCAL_BOT === 'true') {
      console.log('❌ Local bot COMPLETELY DISABLED via DISABLE_LOCAL_BOT environment variable');
      this.bot = null;
      return;
    }
    
    // Если нет токена, тоже не запускаем бота
    if (!TELEGRAM_TOKEN) {
      console.log('❌ No TELEGRAM_BOT_TOKEN provided, bot disabled');
      this.bot = null;
      return;
    }
    
    this.bot = new TelegramBot(TELEGRAM_TOKEN, { 
      polling: false  // Отключаем автополling
    });
    
    // Добавляем обработчик для успешного запуска polling
    this.bot.on('polling_error', (error) => {
      console.error('Telegram polling error:', error);
      this.isPolling = false;
      
      // Проверяем тип ошибки и используем экспоненциальные задержки
      const getRetryDelay = (attempt: number) => Math.min(1000 * Math.pow(2, attempt), 300000); // Макс 5 мин
      
      if (!this.retryAttempts) this.retryAttempts = 0;
      this.retryAttempts++;
      
      if (error.message.includes('409') || error.message.includes('Conflict')) {
        console.log('Conflict detected, stopping current polling and restarting in 10 seconds...');
        setTimeout(() => {
          this.retryAttempts = 0; // Сбрасываем счетчик после успешного восстановления
          if (!this.isPolling) {
            this.startBot();
          }
        }, 10000);
      } else if (error.code === 'ECONNRESET' || error.code === 'ECONNREFUSED' || error.code === 'EFATAL') {
        const delay = getRetryDelay(this.retryAttempts);
        console.log(`Connection error (attempt ${this.retryAttempts}), retrying in ${delay/1000} seconds...`);
        
        // Если слишком много попыток, останавливаем бот на большее время
        if (this.retryAttempts > 10) {
          console.error('Too many retry attempts, stopping bot for 10 minutes');
          setTimeout(() => {
            this.retryAttempts = 0;
            if (!this.isPolling) {
              this.startBot();
            }
          }, 600000); // 10 минут
          return;
        }
        
        setTimeout(() => {
          if (!this.isPolling) {
            this.startBot();
          }
        }, delay);
      } else {
        const delay = getRetryDelay(this.retryAttempts);
        console.log(`Unknown polling error (attempt ${this.retryAttempts}), retrying in ${delay/1000} seconds...`);
        setTimeout(() => {
          if (!this.isPolling) {
            this.startBot();
          }
        }, delay);
      }
    });

    this.setupHandlers();
    
    // Запускаем с задержкой, чтобы избежать конфликтов
    setTimeout(() => {
      this.startBot();
    }, 3000);
    
    console.log('Telegram bot initialized with token:', TELEGRAM_TOKEN ? 'Token present' : 'No token');
  }

  private async startBot() {
    if (!this.bot) {
      console.log('Bot is disabled, skipping start');
      return;
    }
    
    if (this.isPolling) {
      console.log('Bot is already polling, stopping first...');
      await this.stopBot();
    }

    try {
      console.log('Starting Telegram bot initialization...');
      
      // Принудительно очищаем предыдущие polling сессии
      try {
        await this.bot.stopPolling({ reason: 'Cleanup before start' });
        console.log('Previous polling stopped successfully');
      } catch (cleanupError) {
        console.log('No previous polling to cleanup:', cleanupError.message);
      }
      
      // Добавляем задержку для полной очистки
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      console.log('Bot instance created:', this.bot ? 'Yes' : 'No');
      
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
    if (!this.bot) {
      console.log('Bot is disabled, skipping handlers setup');
      return;
    }
    
    // Добавляем обработчики событий для диагностики
    this.bot.on('error', (error) => {
      console.error('Telegram bot error:', error);
      // При ошибках бота пробуем перезапустить поллинг
      if (!this.retryAttempts) this.retryAttempts = 0;
      this.retryAttempts++;
      
      if (this.retryAttempts < 5 && !this.isPolling) {
        console.log(`Attempting to restart polling after bot error (attempt ${this.retryAttempts})`);
        setTimeout(() => {
          if (!this.isPolling) {
            this.startBot();
          }
        }, 5000 * this.retryAttempts);
      } else if (this.retryAttempts >= 5) {
        console.error('Too many bot errors, manual intervention may be required');
      }
    });

    // Обработка команды /start
    this.bot.onText(/\/start/, (msg) => {
      console.log('Received /start command from user:', msg.from?.username || msg.from?.id);
      const chatId = msg.chat.id;
      const welcomeMessage = `🏛️ **Хабаровская краевая филармония**

✨ Добро пожаловать в мир высокого искусства!

**Ваш персональный консультант по культурным событиям:**

🎼 **Классическая музыка** — симфонические концерты ДВАСО
🎸 **Современные программы** — рок, джаз, кроссовер  
🌟 **Семейные события** — детские программы и спектакли
🎯 **Пушкинская карта** — льготные билеты для молодежи

Найдите свой идеальный вечер в филармонии!
Напишите жанр или используйте меню ниже ⬇️`;

      const options = {
        reply_markup: {
          keyboard: [
            [{ text: '🎼 Найти концерты' }, { text: '💬 Связаться с нами' }],
            [{ text: '⏰ Время работы' }, { text: '🏛️ Адрес зала' }],
            [{ text: '🎵 Задать вопрос о музыке' }, { text: '↺ Главное меню' }],
            [{ text: '🎯 Пушкинская карта' }, { text: '🌟 Для детей' }]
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
      
      // Специальная обработка админских команд
      if (msg.text === '/admin_stats') {
        console.log(`[ADMIN_STATS] Direct command received from user: ${msg.from?.username || 'unknown'}, ID: ${msg.chat.id}`);
        const chatId = msg.chat.id;
        
        if (ADMIN_IDS.includes(chatId)) {
          console.log(`[ADMIN_STATS] Admin access granted for user: ${chatId}`);
          try {
            await this.handleAdminStats(chatId);
            console.log(`[ADMIN_STATS] Stats sent successfully to user: ${chatId}`);
          } catch (error) {
            console.error(`[ADMIN_STATS] Error sending stats to user ${chatId}:`, error);
            await this.bot.sendMessage(chatId, '❌ Ошибка при получении статистики.');
          }
        } else {
          console.log(`[ADMIN_STATS] Access denied for user ID: ${chatId}`);
          await this.bot.sendMessage(chatId, '❌ Доступ запрещен. Команда доступна только администраторам.');
        }
        return;
      }
      
      // Обрабатываем все остальные текстовые сообщения
      if (msg.text) {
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
    
    // Записываем статистику
    await this.recordUserActivity(msg, 'text', userText);
    
    // Проверяем админские команды
    if (userText === '/admin_stats') {
      console.log(`[ADMIN_STATS] Command received from user: ${msg.from?.username || 'unknown'}, ID: ${chatId}`);
      console.log(`[ADMIN_STATS] Current admin IDs: ${ADMIN_IDS.join(', ')}`);
      console.log(`[ADMIN_STATS] User ID ${chatId} is admin: ${ADMIN_IDS.includes(chatId)}`);
      
      if (ADMIN_IDS.includes(chatId)) {
        console.log(`[ADMIN_STATS] Admin access granted for user: ${chatId}`);
        try {
          await this.handleAdminStats(chatId);
          console.log(`[ADMIN_STATS] Stats sent successfully to user: ${chatId}`);
        } catch (error) {
          console.error(`[ADMIN_STATS] Error sending stats to user ${chatId}:`, error);
          await this.bot.sendMessage(chatId, '❌ Ошибка при получении статистики.');
        }
        return;
      } else {
        console.log(`[ADMIN_STATS] Access denied for user ID: ${chatId}`);
        await this.bot.sendMessage(chatId, '❌ Доступ запрещен. Команда доступна только администраторам.');
        return;
      }
    }
    
    if (ADMIN_IDS.includes(chatId)) {
      if (userText.startsWith('/admin_broadcast ')) {
        await this.handleAdminBroadcast(chatId, userText.substring(16));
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
      // Проверяем, ждет ли пользователь уточнения
      const userContext = this.userContexts.get(chatId);
      
      // Отладочная информация для каскадного диалога
      console.log(`[DEBUG] User context for ${chatId}:`, userContext ? 'exists' : 'not found');
      if (userContext?.awaitingRefinement) {
        console.log(`[DEBUG] Awaiting refinement stage: ${userContext.awaitingRefinement.stage}`);
        console.log(`[DEBUG] Original query: ${userContext.awaitingRefinement.originalQuery}`);
      }
      
      // Проверяем активный диалог с музыкальными вопросами
      if (userContext?.musicQuestions?.isActive) {
        await this.handleMusicQuestionAnswer(chatId, userText);
        return;
      }
      
      if (userContext?.awaitingRefinement) {
        const refinement = userContext.awaitingRefinement;
        
        if (refinement.stage === 'month') {
          // Пользователь выбрал месяц, теперь применяем фильтрацию
          const monthMapping = {
            'январь': '01', 'января': '01',
            'февраль': '02', 'февраля': '02',
            'март': '03', 'марта': '03',
            'апрель': '04', 'апреля': '04',
            'май': '05', 'мая': '05',
            'июнь': '06', 'июня': '06',
            'июль': '07', 'июля': '07',
            'август': '08', 'августа': '08',
            'сентябрь': '09', 'сентября': '09', 'сентябре': '09',
            'октябрь': '10', 'октября': '10', 'октябре': '10',
            'ноябрь': '11', 'ноября': '11', 'ноябре': '11',
            'декабрь': '12', 'декабря': '12', 'декабре': '12',
            // Ошибки голосового распознавания
            'синтябрь': '09', 'синтября': '09', 'синтябре': '09',
            'октабрь': '10', 'октабря': '10', 'октябре': '10',
            'нобрь': '11', 'нобря': '11', 'нобре': '11'
          };
          
          // Обработка множественных месяцев через "и"
          const userTextLower = userText.toLowerCase();
          const selectedMonths = [];
          
          // Проверяем наличие союзов для множественного выбора
          if (userTextLower.includes(' и ') || userTextLower.includes(', ') || userTextLower.includes(' или ')) {
            // Разделяем по различным союзам
            let monthParts = [];
            if (userTextLower.includes(' и ')) {
              monthParts = userTextLower.split(' и ');
            } else if (userTextLower.includes(', ')) {
              monthParts = userTextLower.split(', ');
            } else if (userTextLower.includes(' или ')) {
              monthParts = userTextLower.split(' или ');
            }
            
            for (const part of monthParts) {
              const monthKey = part.trim();
              if (monthMapping[monthKey]) {
                selectedMonths.push(monthMapping[monthKey]);
              }
            }
          } else {
            // Проверяем наличие нескольких месяцев в одной строке (без союзов)
            const foundMonths = [];
            Object.keys(monthMapping).forEach(month => {
              if (userTextLower.includes(month)) {
                foundMonths.push(monthMapping[month]);
              }
            });
            
            if (foundMonths.length > 0) {
              selectedMonths.push(...foundMonths);
            }
          }
          
          if (selectedMonths.length > 0) {
            console.log(`User selected months: ${userText} (${selectedMonths.join(', ')})`);
            
            // Сначала выполняем поиск по оригинальному запросу
            const originalQuery = refinement.originalQuery;
            console.log(`Re-executing original query: "${originalQuery}" with month filter`);
            
            // Определяем тип запроса и получаем правильные события
            let allEvents = [];
            if (originalQuery === 'Детские мероприятия') {
              console.log('Fetching children events for month filtering from both sheets');
              // Получаем события из специального листа "Детские концерты"
              const childrenSheetEvents = await googleSheetsService.fetchChildrenEvents();
              
              // Получаем детские события из основного репертуара
              const mainEvents = await storage.getAllEvents();
              const mainRepoChildrenEvents = mainEvents.filter(event => {
                const searchText = `${event.title} ${event.artist} ${event.description}`.toLowerCase();
                
                // Проверяем время - детские мероприятия только в 12:00
                const isRightTime = event.time === '12:00' || event.time === '12ч';
                
                const isChildEvent = event.ageRestriction === '0+' || 
                       event.ageRestriction === '3+' || 
                       event.ageRestriction === '6+' || 
                       event.genre === 'детские' ||
                       searchText.includes('детск') ||
                       searchText.includes('семейн') ||
                       searchText.includes('сказк');
                
                return isChildEvent && isRightTime;
              });
              
              // Объединяем и убираем дубликаты
              const combinedEvents = [...childrenSheetEvents, ...mainRepoChildrenEvents];
              allEvents = combinedEvents.filter((event, index, self) => 
                index === self.findIndex(e => e.title === event.title && e.date === event.date)
              );
            } else if (originalQuery === 'Пушкинская карта') {
              console.log('Fetching Pushkin Card events for month filtering');
              allEvents = await googleSheetsService.fetchPushkinCardEvents();
            } else {
              // Выполняем поиск заново с оригинальным запросом
              const { keywords, filters } = parseSmartQuery(originalQuery);
              console.log(`Original query parsed - keywords: ${keywords.join(', ')}, filters:`, filters);
              allEvents = await storage.searchEvents(originalQuery, filters);
            }
            console.log(`Found ${allEvents.length} events from original query`);
            
            // Теперь фильтруем по выбранным месяцам
            const filteredEvents = allEvents.filter(event => {
              const eventDate = event.date.toLowerCase();
              const monthNames = {
                '01': 'января', '02': 'февраля', '03': 'марта', '04': 'апреля',
                '05': 'мая', '06': 'июня', '07': 'июля', '08': 'августа',
                '09': 'сентября', '10': 'октября', '11': 'ноября', '12': 'декабря'
              };
              
              // Проверяем, содержит ли дата событий любой из выбранных месяцев
              return selectedMonths.some(monthNum => {
                const monthName = monthNames[monthNum];
                return monthName && eventDate.includes(monthName);
              });
            });
            
            console.log(`Filtered events by month from original query: ${filteredEvents.length}`);
            
            // Переходим к этапу выбора жанра
            userContext.awaitingRefinement = {
              stage: 'genre',
              originalQuery: refinement.originalQuery,
              events: filteredEvents
            };
            
            // Показываем варианты жанров
            const uniqueGenres = filteredEvents
              .map(e => e.genre)
              .filter((genre, i, arr) => genre && genre !== 'Концерт' && arr.indexOf(genre) === i);
            
            if (uniqueGenres.length > 1) {
              // Формируем красивое сообщение для множественных месяцев
              let monthsText = userText.toLowerCase();
              if (selectedMonths.length > 1) {
                const monthNames = {
                  '01': 'январе', '02': 'феврале', '03': 'марте', '04': 'апреле',
                  '05': 'мае', '06': 'июне', '07': 'июле', '08': 'августе',
                  '09': 'сентябре', '10': 'октябре', '11': 'ноябре', '12': 'декабре'
                };
                const monthsList = selectedMonths.map(num => monthNames[num]).filter(Boolean);
                monthsText = monthsList.join(' и ');
              }
              
              let message = `Найдено ${filteredEvents.length} мероприятий в ${monthsText}.\n\n🎵 **Какой жанр Вас интересует?**\n\n`;
              
              uniqueGenres.forEach(genre => {
                const genreEvents = filteredEvents.filter(event => event.genre === genre);
                message += `• **${genre}** (${genreEvents.length} мероприятий)\n`;
              });
              
              message += '\n💡 Напишите или скажите жанр, например: "Классическая музыка", "Джаз", "Рок" или "все"';
              
              await this.bot.sendMessage(chatId, message, { parse_mode: 'Markdown' });
              return;
            } else {
              // Только один жанр или нет жанров, показываем события
              userContext.awaitingRefinement = undefined;
              
              // Формируем красивое сообщение для множественных месяцев
              let monthsText = userText.toLowerCase();
              if (selectedMonths.length > 1) {
                const monthNames = {
                  '01': 'январе', '02': 'феврале', '03': 'марте', '04': 'апреле',
                  '05': 'мае', '06': 'июне', '07': 'июле', '08': 'августе',
                  '09': 'сентябре', '10': 'октябре', '11': 'ноябре', '12': 'декабре'
                };
                const monthsList = selectedMonths.map(num => monthNames[num]).filter(Boolean);
                monthsText = monthsList.join(' и ');
              }
              
              let message = `🎭 **Найденные мероприятия в ${monthsText}:**\n\n`;
              await this.bot.sendMessage(chatId, message, { parse_mode: 'Markdown' });
              
              const sortedEvents = this.sortEventsByDateTime(filteredEvents);
              for (const event of sortedEvents) {
                await this.sendEventCard(chatId, event);
              }
              return;
            }
          }
        } else if (refinement.stage === 'genre') {
          // Пользователь выбрал жанр или исполнителя
          const selectedText = userText.toLowerCase();
          
          // Применяем фильтр к событиям из предыдущего этапа (уже отфильтрованным по месяцам)
          let filteredEvents = refinement.events;
          
          // Если пользователь не выбрал "все", применяем дополнительную фильтрацию
          if (selectedText !== 'все' && selectedText !== 'всё') {
            // Проверяем сложные запросы с несколькими критериями
            const hasComplexQuery = selectedText.includes(' ') && 
                                   (selectedText.includes('концерт') || 
                                    selectedText.includes('карт') || 
                                    selectedText.includes('детей') ||
                                    selectedText.includes('сентябр') ||
                                    selectedText.includes('октябр') ||
                                    selectedText.includes('ноябр') ||
                                    selectedText.includes('декабр'));
            
            if (hasComplexQuery) {
              // Обрабатываем сложный запрос как новый поиск
              console.log(`Complex query detected in cascading dialog: "${userText}"`);
              
              // Специальная обработка для кнопок специальных категорий
              if (selectedText === '🌟 для детей' || selectedText === 'для детей') {
                // Получаем детские мероприятия из обоих источников
                console.log('Fetching children events for cascading dialog from both sheets');
                const childrenSheetEvents = await googleSheetsService.fetchChildrenEvents();
                
                // Получаем детские события из основного репертуара
                const mainEvents = await storage.getAllEvents();
                const mainRepoChildrenEvents = mainEvents.filter(event => {
                  const searchText = `${event.title} ${event.artist} ${event.description}`.toLowerCase();
                  
                  // Проверяем время - детские мероприятия только в 12:00
                  const isRightTime = event.time === '12:00' || event.time === '12ч';
                  
                  const isChildEvent = event.ageRestriction === '0+' || 
                         event.ageRestriction === '3+' || 
                         event.ageRestriction === '6+' || 
                         event.genre === 'детские' ||
                         searchText.includes('детск') ||
                         searchText.includes('семейн') ||
                         searchText.includes('сказк');
                  
                  return isChildEvent && isRightTime;
                });
                
                // Объединяем и убираем дубликаты
                const combinedEvents = [...childrenSheetEvents, ...mainRepoChildrenEvents];
                const childrenEvents = combinedEvents.filter((event, index, self) => 
                  index === self.findIndex(e => e.title === event.title && e.date === event.date)
                );
                
                // Получаем текущий месяц из оригинального запроса
                const currentMonth = refinement.originalQuery.toLowerCase();
                console.log(`Current month from original query: ${currentMonth}`);
                
                // Определяем месяц для фильтрации
                let monthNum = '';
                const monthMapping = {
                  'сентябрь': '09', 'сентября': '09', 'сентябре': '09',
                  'октябрь': '10', 'октября': '10', 'октябре': '10',
                  'ноябрь': '11', 'ноября': '11', 'ноябре': '11',
                  'декабрь': '12', 'декабря': '12', 'декабре': '12'
                };
                
                for (const [month, num] of Object.entries(monthMapping)) {
                  if (currentMonth.includes(month)) {
                    monthNum = num;
                    break;
                  }
                }
                
                if (monthNum) {
                  // Фильтруем детские мероприятия по месяцу
                  const monthNames = {
                    '09': 'сентября', '10': 'октября', '11': 'ноября', '12': 'декабря'
                  };
                  const monthName = monthNames[monthNum];
                  
                  if (monthName) {
                    filteredEvents = childrenEvents.filter(event => {
                      const eventDate = event.date.toLowerCase();
                      return eventDate.includes(monthName);
                    });
                    console.log(`Filtered children events for ${monthName}: ${filteredEvents.length}`);
                  }
                } else {
                  // Если месяц не определен, показываем все детские мероприятия
                  filteredEvents = childrenEvents;
                  console.log(`All children events: ${filteredEvents.length}`);
                }
              } else {
                // Обычная обработка других сложных запросов
                const complexKeywords = [];
                
                // Проверяем исполнителей
                if (selectedText.includes('гвори') || selectedText.includes('глори')) {
                  complexKeywords.push('глория');
                }
                if (selectedText.includes('симфонический')) {
                  complexKeywords.push('дальневосточный академический симфонический');
                }
                
                // Фильтруем по ключевым словам
                if (complexKeywords.length > 0) {
                  filteredEvents = refinement.events.filter(event => {
                    const searchText = `${event.title} ${event.artist} ${event.description}`.toLowerCase();
                    return complexKeywords.some(keyword => searchText.includes(keyword));
                  });
                }
              }
            } else {
              // Обычная фильтрация для простых запросов
              
              // Обрабатываем голосовые ошибки для исполнителей
              let searchTerm = selectedText;
              if (selectedText.includes('гвори') || selectedText.includes('глори')) {
                searchTerm = 'глория';
              }
              
              // Ищем по жанру
              filteredEvents = refinement.events.filter(event => 
                event.genre.toLowerCase().includes(searchTerm)
              );
              
              // Если не найдено по жанру, ищем по исполнителю
              if (filteredEvents.length === 0) {
                filteredEvents = refinement.events.filter(event => 
                  event.artist.toLowerCase().includes(searchTerm)
                );
              }
              
              // Если не найдено по исполнителю, ищем по названию
              if (filteredEvents.length === 0) {
                filteredEvents = refinement.events.filter(event => 
                  event.title.toLowerCase().includes(searchTerm)
                );
              }
            }
          }
          
          if (filteredEvents.length > 0) {
            console.log(`User selected: ${userText}, found ${filteredEvents.length} events`);
            
            userContext.awaitingRefinement = undefined;
            
            let message = `🎭 **Найденные мероприятия по запросу "${userText}":**\n\n`;
            await this.bot.sendMessage(chatId, message, { parse_mode: 'Markdown' });
            
            const sortedEvents = this.sortEventsByDateTime(filteredEvents);
            for (const event of sortedEvents) {
              await this.sendEventCard(chatId, event);
            }
            return;
          } else {
            // Ничего не найдено по уточнению, показываем все события из предыдущего фильтра
            userContext.awaitingRefinement = undefined;
            
            let message = `🎭 **Все найденные мероприятия:**\n\n`;
            await this.bot.sendMessage(chatId, message, { parse_mode: 'Markdown' });
            
            const sortedEvents = this.sortEventsByDateTime(refinement.events);
            for (const event of sortedEvents) {
              await this.sendEventCard(chatId, event);
            }
            return;
          }
        }
      }

      // Обработка кнопок клавиатуры
      if (userText === '💬 Связаться с нами' || userText === '📞 Связаться с нами') {
        await this.handleContactsAndInfo(chatId);
        return;
      }

      if (userText === '🏛️ Адрес зала' || userText === '📍 Адрес') {
        await this.handleAddress(chatId);
        return;
      }

      if (userText === '⏰ Время работы' || userText === '🕐 Время работы') {
        await this.handleWorkingHours(chatId);
        return;
      }

      if (userText === '🎼 Найти концерты' || userText === '🎵 Найти концерты') {
        await this.bot.sendMessage(chatId, 
          '🎼 **Поиск концертов**\n\n✨ Расскажите, что Вас интересует:\n\n🎵 Жанр музыки: "рок", "классика", "джаз"\n🎭 Название коллектива: "ДВАСО", "Глория"\n📅 Дата: "сегодня", "завтра", "выходные"\n\nИли просто опишите свои предпочтения!', 
          { parse_mode: 'Markdown' });
        return;
      }

      if (userText === '🎯 Пушкинская карта' || userText === '🎭 Пушкинская карта') {
        await this.handlePushkinCard(chatId);
        return;
      }

      if (userText === '🌟 Для детей' || userText === '👶 Для детей') {
        await this.handleChildrenEvents(chatId);
        return;
      }

      if (userText === '↺ Главное меню' || userText === '🔄 Начало') {
        await this.handleRestart(chatId);
        return;
      }

      if (userText === '🎵 Задать вопрос о музыке') {
        await this.handleMusicQuestion(chatId);
        return;
      }

      // Проверяем составные запросы с билетами - приоритизируем поиск вместо FAQ
      const ticketKeywords = ['билеты', 'касса', 'купить билеты', 'заказать билеты', 'стоимость билетов', 'цена билетов', 'цены', 'сколько стоит'];
      const timeKeywords = ['сегодня', 'завтра', 'выходные', 'суббота', 'воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'утром', 'днем', 'вечером', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
      const placeKeywords = ['филармония', 'зал', 'сцена', 'концертный зал', 'где', 'место'];
      const artistKeywords = ['орни', 'двасо', 'хор', 'капелла', 'оркестр', 'плотникова', 'глория', 'николаева', 'русу', 'гвори', 'гвория'];
      
      const hasTickets = ticketKeywords.some(keyword => userText.toLowerCase().includes(keyword));
      const hasTimeOrPlace = timeKeywords.some(keyword => userText.toLowerCase().includes(keyword)) || 
                            placeKeywords.some(keyword => userText.toLowerCase().includes(keyword)) ||
                            artistKeywords.some(keyword => userText.toLowerCase().includes(keyword));
      
      let skipFAQ = false;
      let skipPolite = false;
      
      // Проверяем сложные запросы в контексте каскадного диалога
      const isComplexCascadingQuery = userText.toLowerCase().includes('концерт') && 
                                     (userText.toLowerCase().includes('пушкинская') || 
                                      userText.toLowerCase().includes('карта') || 
                                      userText.toLowerCase().includes('детей') ||
                                      userText.toLowerCase().includes('сентябр') ||
                                      userText.toLowerCase().includes('октябр') ||
                                      userText.toLowerCase().includes('ноябр') ||
                                      userText.toLowerCase().includes('декабр') ||
                                      userText.toLowerCase().includes('гвори') ||
                                      userText.toLowerCase().includes('симфонический'));
      
      if (isComplexCascadingQuery) {
        console.log('Complex cascading query detected, should not initiate new search');
        // Этот запрос будет обработан системой каскадного диалога выше
        // НЕ начинаем новый поиск, если это ответ в каскадном диалоге
        
        // Проверяем, есть ли активный каскадный диалог
        const userContext = this.userContexts.get(chatId);
        if (!userContext?.awaitingRefinement) {
          console.log('No active cascading dialog, treating as regular search');
          // Продолжаем обработку как обычный поиск
        } else {
          console.log('Active cascading dialog found, skipping new search');
          return;
        }
      }
      
      if (hasTickets && hasTimeOrPlace) {
        console.log('Composite query detected in text: tickets + search criteria, prioritizing search over FAQ and polite responses');
        skipFAQ = true; // Пропускаем FAQ и переходим к поиску
        skipPolite = true; // Пропускаем вежливые ответы
      } else if (hasTickets) {
        console.log('Tickets query detected: redirecting to search');
        skipFAQ = true; // Все запросы о билетах идут в поиск
        skipPolite = true;
      }

      // Специальная обработка запросов "все" и "все концерты" - ПРИОРИТЕТ!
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

      // Проверка на вежливые фразы (только если не составной запрос)
      if (!skipPolite) {
        const politeResponse = findBestResponse(userText);
        if (politeResponse) {
          console.log(`[DEBUG] Polite response triggered for: "${userText}"`);
          await this.bot.sendMessage(chatId, politeResponse);
          return;
        }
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

      // Интеллектуальный поиск событий с парсингом запроса
      console.log('Starting smart query parsing for:', userText);
      try {
        // Расширяем запрос синонимами
        const expandedQuery = this.expandQueryWithSynonyms(userText);
        console.log('Original query:', userText, '-> Expanded query:', expandedQuery);
        
        const parsedQuery = parseSmartQuery(expandedQuery);
        console.log('Parsed query result:', JSON.stringify(parsedQuery, null, 2));
        
        console.log('Searching events with keywords:', parsedQuery.keywords.join(' '), 'and filters:', parsedQuery.filters);
        let events = await storage.searchEvents(parsedQuery.keywords.join(' '), parsedQuery.filters);
        console.log('Found events count:', events.length);
        
        // Записываем статистику поиска
        await this.recordUserActivity(
          { chat: { id: chatId }, from: { id: chatId, username: '', first_name: '' } } as TelegramBot.Message,
          'text',
          userText,
          'general',
          'search',
          events.length
        );
        
        // Сбрасываем контекст каскадной системы при новом поиске
        let userContext = this.userContexts.get(chatId);
        if (userContext && userContext.awaitingRefinement) {
          userContext.awaitingRefinement = undefined;
        }
        
        // Сохраняем контекст поискового запроса
        this.userContexts.set(chatId, {
          lastQuery: userText,
          lastQueryType: 'general',
          lastResults: events
        });
        
        // Проверяем приоритетные слова для специальной обработки
        const priorityWords = ['спектакль', 'спектакли', 'спектаклей', 'спектакля', 'сказка', 'сказки', 'сказок', 'сказке', 'театр', 'театра', 'театру', 'геликон'];
        const hasPriorityWord = priorityWords.some(word => userText.toLowerCase().includes(word));
        
        // Проверяем месяцы как приоритетные
        const monthWords = ['январь', 'января', 'февраль', 'февраля', 'март', 'марта', 'апрель', 'апреля', 'май', 'мая', 'июнь', 'июня', 'июль', 'июля', 'август', 'августа', 'сентябрь', 'сентября', 'октябрь', 'октября', 'ноябрь', 'ноября', 'декабрь', 'декабря'];
        const hasMonthWord = monthWords.some(month => userText.toLowerCase().includes(month));
        
        // Проверяем комбинированные запросы с детскими мероприятиями
        const childrenKeywords = ['детей', 'детям', 'детские', 'детских', 'детской', 'детскому', 'малышам', 'дошкольникам', 'школьникам', 'ребятам', 'kids', 'children'];
        const hasChildrenKeyword = childrenKeywords.some(word => userText.toLowerCase().includes(word));
        
        // Проверяем комбинированные запросы с Пушкинской картой
        const pushkinKeywords = ['пушкинская', 'пушкинскую', 'пушкинской', 'карта', 'карты', 'карте', 'карту', 'pushkin'];
        const hasPushkinKeyword = pushkinKeywords.some(word => userText.toLowerCase().includes(word));
        
        // Проверяем, если пользователь запрашивает только месяц (без других критериев)
        const uniqueKeywords = [...new Set(parsedQuery.keywords)];
        const isMonthOnlyQuery = hasMonthWord && uniqueKeywords.length === 1 && Object.keys(parsedQuery.filters).length === 0;
        
        // Проверяем комбинированные запросы (коллектив + дополнительные условия)
        const collectiveKeywords = [
          // Симфонический оркестр
          'дальневосточный', 'академический', 'симфонический', 'двасо', 'симфония', 'симфонии',
          // Русский оркестр народных инструментов
          'орни', 'русский', 'оркестр', 'народных', 'инструментов', 'народники', 'фольклор',
          // Хоровая капелла
          'хоровая', 'капелла', 'хор', 'хору', 'хора', 'вокал', 'пение', 'певцы',
          // Театр Геликон
          'геликон', 'театр', 'спектакль', 'спектакли', 'драма', 'комедия', 'постановка',
          // Ансамбль Глория
          'глория', 'глори', 'гвори', 'гвория',
          // Другие исполнители
          'солист', 'солисты', 'дуэт', 'трио', 'квартет', 'квинтет', 'октет', 'нонет',
          'творческое', 'объединение', 'коллектив', 'музыканты', 'артисты'
        ];
        
        const hasCollectiveKeyword = uniqueKeywords.some(keyword => 
          collectiveKeywords.includes(keyword.toLowerCase())
        );
        
        const isComplexQuery = hasCollectiveKeyword && (hasChildrenKeyword || hasPushkinKeyword || hasMonthWord);
        
        console.log('Complex query detection:', {
          hasCollectiveKeyword,
          hasChildrenKeyword,
          hasPushkinKeyword,
          hasMonthWord,
          isComplexQuery,
          keywords: uniqueKeywords
        });
        
        console.log('Month detection debug:', {
          hasMonthWord,
          uniqueKeywords,
          uniqueKeywordsLength: uniqueKeywords.length,
          filtersLength: Object.keys(parsedQuery.filters).length,
          isMonthOnlyQuery
        });
        
        // Обработка комбинированных запросов
        if (isComplexQuery) {
          console.log('Processing complex query with multiple conditions');
          
          // Получаем события для основного критерия (коллектив)
          let baseEvents = events;
          
          // Если в запросе есть "для детей" - пересекаем с детскими мероприятиями
          if (hasChildrenKeyword) {
            console.log('Complex query includes children keyword, fetching children events');
            const childrenEvents = await googleSheetsService.fetchChildrenEvents();
            
            // Отладочный вывод всех детских событий
            console.log('All children events:');
            childrenEvents.forEach((event, index) => {
              console.log(`${index + 1}. ${event.title} | Artist: ${event.artist} | Description: ${event.description}`);
            });
            
            // Находим пересечение: события коллектива ИЗ детских мероприятий
            let matchedChildrenEvents = childrenEvents.filter(childEvent => {
              const searchText = `${childEvent.title} ${childEvent.artist} ${childEvent.description}`.toLowerCase();
              
              // Для Глории ищем только прямые совпадения в тексте
              const gloriaKeywords = ['глория', 'глори', 'гвори', 'гвория'];
              const hasGloriaKeyword = parsedQuery.keywords.some(keyword => 
                gloriaKeywords.includes(keyword.toLowerCase())
              );
              
              if (hasGloriaKeyword) {
                const gloriaMatch = gloriaKeywords.some(variant => 
                  searchText.includes(variant)
                );
                console.log(`Checking child event: ${childEvent.title} - Gloria search: ${gloriaMatch} | Search text: ${searchText}`);
                return gloriaMatch;
              }
              
              // Для других коллективов используем стандартную логику
              const directMatch = parsedQuery.keywords.some(keyword => 
                searchText.includes(keyword.toLowerCase())
              );
              
              const synonymMatch = this.checkCollectiveSynonyms(searchText, parsedQuery.keywords);
              
              console.log(`Checking child event: ${childEvent.title} - Direct: ${directMatch}, Synonym: ${synonymMatch}`);
              
              return directMatch || synonymMatch;
            });
            
            // Дополнительно ищем детские события в основном репертуаре
            const mainRepoChildrenEvents = events.filter(event => {
              const searchText = `${event.title} ${event.artist} ${event.description}`.toLowerCase();
              
              // Проверяем, что это детское событие
              const isChildEvent = event.ageRestriction === '0+' || 
                                 event.ageRestriction === '3+' || 
                                 event.ageRestriction === '6+' || 
                                 event.genre === 'детские' ||
                                 searchText.includes('детск') ||
                                 searchText.includes('семейн') ||
                                 searchText.includes('сказк');
              
              if (!isChildEvent) return false;
              
              // Для Глории ищем только прямые совпадения в тексте
              const gloriaKeywords = ['глория', 'глори', 'гвори', 'гвория'];
              const hasGloriaKeyword = parsedQuery.keywords.some(keyword => 
                gloriaKeywords.includes(keyword.toLowerCase())
              );
              
              if (hasGloriaKeyword) {
                const gloriaMatch = gloriaKeywords.some(variant => 
                  searchText.includes(variant)
                );
                console.log(`Checking main repo child event: ${event.title} - Gloria search: ${gloriaMatch} | Search text: ${searchText}`);
                return gloriaMatch;
              }
              
              // Для других коллективов используем стандартную логику
              const directMatch = parsedQuery.keywords.some(keyword => 
                searchText.includes(keyword.toLowerCase())
              );
              
              const synonymMatch = this.checkCollectiveSynonyms(searchText, parsedQuery.keywords);
              
              return directMatch || synonymMatch;
            });
            
            // Объединяем результаты из обоих источников
            const allMatchedEvents = [...matchedChildrenEvents, ...mainRepoChildrenEvents];
            
            // Убираем дубликаты по названию
            const uniqueEvents = allMatchedEvents.filter((event, index, self) => 
              index === self.findIndex(e => e.title === event.title)
            );
            
            baseEvents = uniqueEvents;
            
            console.log(`Found ${matchedChildrenEvents.length} from children sheet + ${mainRepoChildrenEvents.length} from main repo = ${baseEvents.length} total children events matching collective criteria`);
          }
          
          // Если в запросе есть "пушкинская карта" - пересекаем с событиями Пушкинской карты
          if (hasPushkinKeyword) {
            console.log('Complex query includes Pushkin card keyword, fetching Pushkin card events');
            const pushkinEvents = await googleSheetsService.fetchPushkinCardEvents();
            
            // Находим пересечение: события коллектива ИЗ Пушкинской карты
            baseEvents = pushkinEvents.filter(pushkinEvent => {
              const searchText = `${pushkinEvent.title} ${pushkinEvent.artist} ${pushkinEvent.description}`.toLowerCase();
              
              // Для Глории ищем только прямые совпадения в тексте
              const gloriaKeywords = ['глория', 'глори', 'гвори', 'гвория'];
              const hasGloriaKeyword = parsedQuery.keywords.some(keyword => 
                gloriaKeywords.includes(keyword.toLowerCase())
              );
              
              if (hasGloriaKeyword) {
                const gloriaMatch = gloriaKeywords.some(variant => 
                  searchText.includes(variant)
                );
                console.log(`Checking Pushkin event: ${pushkinEvent.title} - Gloria search: ${gloriaMatch}`);
                return gloriaMatch;
              }
              
              // Для других коллективов используем стандартную логику
              const directMatch = parsedQuery.keywords.some(keyword => 
                searchText.includes(keyword.toLowerCase())
              );
              
              const synonymMatch = this.checkCollectiveSynonyms(searchText, parsedQuery.keywords);
              
              console.log(`Checking Pushkin event: ${pushkinEvent.title} - Direct: ${directMatch}, Synonym: ${synonymMatch}`);
              
              return directMatch || synonymMatch;
            });
            
            console.log(`Found ${baseEvents.length} Pushkin card events matching collective criteria`);
          }
          
          // Если в запросе есть месяц - дополнительно фильтруем по месяцу
          if (hasMonthWord) {
            console.log('Complex query includes month, applying month filter');
            const monthMapping = {
              'январь': '01', 'января': '01',
              'февраль': '02', 'февраля': '02',
              'март': '03', 'марта': '03',
              'апрель': '04', 'апреля': '04',
              'май': '05', 'мая': '05',
              'июнь': '06', 'июня': '06',
              'июль': '07', 'июля': '07',
              'август': '08', 'августа': '08',
              'сентябрь': '09', 'сентября': '09',
              'октябрь': '10', 'октября': '10',
              'ноябрь': '11', 'ноября': '11',
              'декабрь': '12', 'декабря': '12'
            };
            
            let targetMonth = '';
            Object.keys(monthMapping).forEach(month => {
              if (userText.toLowerCase().includes(month)) {
                targetMonth = monthMapping[month];
              }
            });
            
            if (targetMonth) {
              const monthNames = {
                '01': ['январь', 'января'],
                '02': ['февраль', 'февраля'],
                '03': ['март', 'марта'],
                '04': ['апрель', 'апреля'],
                '05': ['май', 'мая'],
                '06': ['июнь', 'июня'],
                '07': ['июль', 'июля'],
                '08': ['август', 'августа'],
                '09': ['сентябрь', 'сентября'],
                '10': ['октябрь', 'октября'],
                '11': ['ноябрь', 'ноября'],
                '12': ['декабрь', 'декабря']
              };
              
              baseEvents = baseEvents.filter(event => {
                const eventDate = event.date.toLowerCase();
                const matchesMonth = eventDate.includes(`.${targetMonth}.`) || 
                                   eventDate.includes(`-${targetMonth}-`) ||
                                   (monthNames[targetMonth] && monthNames[targetMonth].some(name => eventDate.includes(name)));
                return matchesMonth;
              });
              
              console.log(`After month filtering: ${baseEvents.length} events`);
            }
          }
          
          // Обновляем список событий
          events = baseEvents;
          
          // Сохраняем контекст для комбинированного запроса
          this.userContexts.set(chatId, {
            lastQuery: userText,
            lastQueryType: hasChildrenKeyword ? 'children' : hasPushkinKeyword ? 'pushkin' : 'general',
            lastResults: events
          });
          
          console.log(`Complex query processed: ${events.length} events found`);
        }

        // Специальная обработка для запросов только о месяце
        if (isMonthOnlyQuery) {
          console.log('Month-only query detected, setting up cascading refinement');
        } else if (hasMonthWord && userText.trim().toLowerCase() === userText.trim().toLowerCase()) {
          // Альтернативная проверка: если запрос содержит только месяц
          const cleanText = userText.trim().toLowerCase();
          const isSimpleMonth = monthWords.some(month => cleanText === month);
          
          if (isSimpleMonth) {
            console.log('Simple month query detected via alternative check:', cleanText);
            // Дублируем логику для простого месячного запроса
            const allEvents = await storage.getAllEvents();
            
            const monthMapping = {
              'январь': '01', 'января': '01',
              'февраль': '02', 'февраля': '02',
              'март': '03', 'марта': '03',
              'апрель': '04', 'апреля': '04',
              'май': '05', 'мая': '05',
              'июнь': '06', 'июня': '06',
              'июль': '07', 'июля': '07',
              'август': '08', 'августа': '08',
              'сентябрь': '09', 'сентября': '09',
              'октябрь': '10', 'октября': '10',
              'ноябрь': '11', 'ноября': '11',
              'декабрь': '12', 'декабря': '12'
            };
            
            let targetMonth = '';
            Object.keys(monthMapping).forEach(month => {
              if (cleanText.includes(month)) {
                targetMonth = monthMapping[month];
              }
            });
            
            if (targetMonth) {
              const monthNames = {
                '01': ['январь', 'января'],
                '02': ['февраль', 'февраля'],
                '03': ['март', 'марта'],
                '04': ['апрель', 'апреля'],
                '05': ['май', 'мая'],
                '06': ['июнь', 'июня'],
                '07': ['июль', 'июля'],
                '08': ['август', 'августа'],
                '09': ['сентябрь', 'сентября'],
                '10': ['октябрь', 'октября'],
                '11': ['ноябрь', 'ноября'],
                '12': ['декабрь', 'декабря']
              };
              
              const monthEvents = allEvents.filter(event => {
                const eventDate = event.date.toLowerCase();
                return eventDate.includes(`.${targetMonth}.`) || 
                       eventDate.includes(`-${targetMonth}-`) ||
                       (monthNames[targetMonth] && monthNames[targetMonth].some(name => eventDate.includes(name)));
              });
              
              console.log(`Found ${monthEvents.length} events for month ${targetMonth} via alternative check`);
              
              if (monthEvents.length === 0) {
                await this.bot.sendMessage(chatId, 
                  `По запросу "${userText}" мероприятий не найдено. Попробуйте написать или сказать другие критерии поиска, либо свяжитесь с нашим оператором для получения более подробной информации.`);
                return;
              }
              
              if (monthEvents.length > 3) {
                const uniqueGenres = monthEvents
                  .map(e => e.genre)
                  .filter((genre, i, arr) => genre && genre !== 'Концерт' && arr.indexOf(genre) === i);
                
                const uniqueArtists = monthEvents
                  .map(e => e.artist)
                  .filter((artist, i, arr) => artist && artist !== 'Концерт' && artist !== 'Хабаровская краевая филармония' && arr.indexOf(artist) === i)
                  .slice(0, 8);
                
                let message = `🎼 **Найдено ${monthEvents.length} мероприятий в ${userText.toLowerCase()}**\n\n`;
                
                if (uniqueGenres.length > 0) {
                  message += `🎵 **Жанры:**\n`;
                  uniqueGenres.forEach(genre => {
                    const genreEvents = monthEvents.filter(event => event.genre === genre);
                    message += `• ${genre} (${genreEvents.length})\n`;
                  });
                  message += '\n';
                }
                
                if (uniqueArtists.length > 0) {
                  message += `🎭 **Исполнители:**\n`;
                  uniqueArtists.forEach(artist => {
                    const artistEvents = monthEvents.filter(event => event.artist === artist);
                    message += `• ${artist} (${artistEvents.length})\n`;
                  });
                  message += '\n';
                }
                
                message += `💡 **Уточните что вас интересует:**\n`;
                message += `• Напишите жанр: "классика", "рок", "джаз"\n`;
                message += `• Напишите исполнителя: "ДВАСО", "Геликон"\n`;
                message += `• Или скажите "все" для показа всех мероприятий`;
                
                this.userContexts.set(chatId, {
                  lastQuery: userText,
                  lastQueryType: 'general',
                  lastResults: monthEvents,
                  awaitingRefinement: {
                    stage: 'genre',
                    originalQuery: userText,
                    events: monthEvents
                  }
                });
                
                await this.bot.sendMessage(chatId, message, { parse_mode: 'Markdown' });
                return;
              } else {
                let message = `🎼 **Мероприятия в ${userText.toLowerCase()}:**\n\n`;
                await this.bot.sendMessage(chatId, message, { parse_mode: 'Markdown' });
                
                const sortedEvents = this.sortEventsByDateTime(monthEvents);
                for (const event of sortedEvents) {
                  await this.sendEventCard(chatId, event);
                }
                return;
              }
            }
          }
        }
        
        if (isMonthOnlyQuery) {
          console.log('Month-only query detected, setting up cascading refinement');
          
          // Получаем все события для месяца
          const allEvents = await storage.getAllEvents();
          
          // Фильтруем по месяцу
          const monthMapping = {
            'январь': '01', 'января': '01',
            'февраль': '02', 'февраля': '02',
            'март': '03', 'марта': '03',
            'апрель': '04', 'апреля': '04',
            'май': '05', 'мая': '05',
            'июнь': '06', 'июня': '06',
            'июль': '07', 'июля': '07',
            'август': '08', 'августа': '08',
            'сентябрь': '09', 'сентября': '09', 'сентябре': '09',
            'октябрь': '10', 'октября': '10', 'октябре': '10',
            'ноябрь': '11', 'ноября': '11', 'ноябре': '11',
            'декабрь': '12', 'декабря': '12', 'декабре': '12'
          };
          
          let targetMonth = '';
          Object.keys(monthMapping).forEach(month => {
            if (userText.toLowerCase().includes(month)) {
              targetMonth = monthMapping[month];
            }
          });
          
          if (targetMonth) {
            const monthNames = {
              '01': ['январь', 'января'],
              '02': ['февраль', 'февраля'],
              '03': ['март', 'марта'],
              '04': ['апрель', 'апреля'],
              '05': ['май', 'мая'],
              '06': ['июнь', 'июня'],
              '07': ['июль', 'июля'],
              '08': ['август', 'августа'],
              '09': ['сентябрь', 'сентября'],
              '10': ['октябрь', 'октября'],
              '11': ['ноябрь', 'ноября'],
              '12': ['декабрь', 'декабря']
            };
            
            const monthEvents = allEvents.filter(event => {
              const eventDate = event.date.toLowerCase();
              return eventDate.includes(`.${targetMonth}.`) || 
                     eventDate.includes(`-${targetMonth}-`) ||
                     (monthNames[targetMonth] && monthNames[targetMonth].some(name => eventDate.includes(name)));
            });
            
            console.log(`Found ${monthEvents.length} events for month ${targetMonth}`);
            
            if (monthEvents.length === 0) {
              await this.bot.sendMessage(chatId, 
                `По запросу "${userText}" мероприятий не найдено. Попробуйте написать или сказать другие критерии поиска, либо свяжитесь с нашим оператором для получения более подробной информации.`);
              return;
            }
            
            if (monthEvents.length > 3) {
              // Много событий - предлагаем уточнение по жанрам/коллективам
              const uniqueGenres = monthEvents
                .map(e => e.genre)
                .filter((genre, i, arr) => genre && genre !== 'Концерт' && arr.indexOf(genre) === i);
              
              const uniqueArtists = monthEvents
                .map(e => e.artist)
                .filter((artist, i, arr) => artist && artist !== 'Концерт' && artist !== 'Хабаровская краевая филармония' && arr.indexOf(artist) === i)
                .slice(0, 8); // Ограничиваем количество исполнителей
              
              let message = `🎼 **Найдено ${monthEvents.length} мероприятий в ${userText.toLowerCase()}**\n\n`;
              
              if (uniqueGenres.length > 0) {
                message += `🎵 **Жанры:**\n`;
                uniqueGenres.forEach(genre => {
                  const genreEvents = monthEvents.filter(event => event.genre === genre);
                  message += `• ${genre} (${genreEvents.length})\n`;
                });
                message += '\n';
              }
              
              if (uniqueArtists.length > 0) {
                message += `🎭 **Исполнители:**\n`;
                uniqueArtists.forEach(artist => {
                  const artistEvents = monthEvents.filter(event => event.artist === artist);
                  message += `• ${artist} (${artistEvents.length})\n`;
                });
                message += '\n';
              }
              
              message += `💡 **Уточните что вас интересует:**\n`;
              message += `• Напишите жанр: "классика", "рок", "джаз"\n`;
              message += `• Напишите исполнителя: "ДВАСО", "Геликон"\n`;
              message += `• Или скажите "все" для показа всех мероприятий`;
              
              // Сохраняем контекст для дальнейшего уточнения
              this.userContexts.set(chatId, {
                lastQuery: userText,
                lastQueryType: 'general',
                lastResults: monthEvents,
                awaitingRefinement: {
                  stage: 'genre',
                  originalQuery: userText,
                  events: monthEvents
                }
              });
              
              await this.bot.sendMessage(chatId, message, { parse_mode: 'Markdown' });
              return;
            } else {
              // Мало событий - показываем сразу
              let message = `🎼 **Мероприятия в ${userText.toLowerCase()}:**\n\n`;
              await this.bot.sendMessage(chatId, message, { parse_mode: 'Markdown' });
              
              const sortedEvents = this.sortEventsByDateTime(monthEvents);
              for (const event of sortedEvents) {
                await this.sendEventCard(chatId, event);
              }
              return;
            }
          }
        }
        
        // Для приоритетных запросов фильтруем результаты и показываем уточнение если много
        if (hasPriorityWord || hasMonthWord) {
          console.log('Priority keyword detected, filtering results');
          let filteredEvents = events;
          
          // Фильтруем по театральным запросам
          if (hasPriorityWord) {
            console.log('Filtering for theatrical events...');
            filteredEvents = events.filter(event => {
              const isTheatrical = event.venue?.toLowerCase().includes('геликон') || 
                event.title?.toLowerCase().includes('геликон') ||
                event.title?.toLowerCase().includes('спектакль') ||
                event.description?.toLowerCase().includes('спектакль') ||
                event.description?.toLowerCase().includes('сказка') ||
                event.description?.toLowerCase().includes('театр') ||
                event.artist?.toLowerCase().includes('геликон') ||
                event.artist?.toLowerCase().includes('театр');
              
              // Исключаем рок-события для театральных запросов
              const isRockEvent = event.genre?.toLowerCase().includes('рок') ||
                event.title?.toLowerCase().includes('рок') ||
                event.description?.toLowerCase().includes('рок-музыка') ||
                event.description?.toLowerCase().includes('rock');
              
              if (isTheatrical && !isRockEvent) {
                console.log(`Found theatrical event: ${event.title} - ${event.artist}`);
              }
              return isTheatrical && !isRockEvent;
            });
            console.log(`After theatrical filtering: ${filteredEvents.length} events`);
          }
          
          // Фильтруем по месяцам
          if (hasMonthWord) {
            console.log('Filtering by month...');
            const monthMapping = {
              'январь': '01', 'января': '01',
              'февраль': '02', 'февраля': '02',
              'март': '03', 'марта': '03',
              'апрель': '04', 'апреля': '04',
              'май': '05', 'мая': '05',
              'июнь': '06', 'июня': '06',
              'июль': '07', 'июля': '07',
              'август': '08', 'августа': '08',
              'сентябрь': '09', 'сентября': '09',
              'октябрь': '10', 'октября': '10',
              'ноябрь': '11', 'ноября': '11',
              'декабрь': '12', 'декабря': '12'
            };
            
            let targetMonth = '';
            Object.keys(monthMapping).forEach(month => {
              if (userText.toLowerCase().includes(month)) {
                targetMonth = monthMapping[month];
              }
            });
            
            console.log(`Target month: ${targetMonth}`);
            
            if (targetMonth) {
              const monthNames = {
                '01': ['январь', 'января'],
                '02': ['февраль', 'февраля'],
                '03': ['март', 'марта'],
                '04': ['апрель', 'апреля'],
                '05': ['май', 'мая'],
                '06': ['июнь', 'июня'],
                '07': ['июль', 'июля'],
                '08': ['август', 'августа'],
                '09': ['сентябрь', 'сентября'],
                '10': ['октябрь', 'октября'],
                '11': ['ноябрь', 'ноября'],
                '12': ['декабрь', 'декабря']
              };
              
              filteredEvents = filteredEvents.filter(event => {
                const eventDate = event.date.toLowerCase();
                const matchesMonth = eventDate.includes(`.${targetMonth}.`) || 
                                   eventDate.includes(`-${targetMonth}-`) ||
                                   (monthNames[targetMonth] && monthNames[targetMonth].some(name => eventDate.includes(name)));
                if (matchesMonth) {
                  console.log(`Found event for month ${targetMonth}: ${event.title} - ${event.date}`);
                }
                return matchesMonth;
              });
            }
            console.log(`After month filtering: ${filteredEvents.length} events`);
          }
          
          // Обновляем события для дальнейшей обработки
          events = filteredEvents;
          
          if (events.length > 3) {
            console.log(`Showing refinement for ${events.length} filtered priority events`);
            await this.sendRefinementSuggestion(chatId, events, userText);
            return;
          }
        }

        // Проверяем, является ли это специфическим жанровым запросом
        const genreQueries = ['рок', 'роковая', 'джаз', 'джазовая', 'блюз', 'поп', 'популярная', 'электронная', 'танцевальная', 'дискотека', 'классика', 'классическая', 'камерная', 'хоровая', 'вокальная', 'инструментальная'];
        const isSpecificGenreQuery = genreQueries.some(genre => userText.toLowerCase().includes(genre));

        // Если запрос был общим (но не жанровым и не приоритетным) и результатов мало/нет, предлагаем показать все события
        if (this.isGeneralQuery(userText) && !this.isShowAllQuery(userText) && !isSpecificGenreQuery && !hasPriorityWord && !hasMonthWord) {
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
        
        // Применяем каскадную систему для любого количества событий больше 3
        if (events.length > 3) {
          console.log(`Applying cascading refinement for ${events.length} events`);
          await this.sendRefinementSuggestion(chatId, events, userText);
          return;
        }

        const botResponse = generateBotResponse(userText, events);
        console.log('Bot response generated:', botResponse);

        // Отправляем текстовый ответ
        await this.bot.sendMessage(chatId, botResponse);
        console.log('Bot response sent successfully');

        // Голосовые ответы временно отключены
        // try {
        //   const shortText = botResponse.length > 500 ? botResponse.substring(0, 500) + '...' : botResponse;
        //   const audioBuffer = await voiceHandler.generateSpeech(shortText);
        //   await this.bot.sendVoice(chatId, audioBuffer, { caption: '🎵 Голосовой ответ' });
        //   console.log('Voice response sent successfully');
        // } catch (voiceError) {
        //   console.log('Voice response not available:', (voiceError as Error).message);
        // }
        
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



  private async handleContactsAndInfo(chatId: number) {
    // Записываем статистику использования кнопки
    await this.recordUserActivity(
      { chat: { id: chatId }, from: { id: chatId, username: '', first_name: '' } } as TelegramBot.Message,
      'button',
      'Связаться с нами',
      'general',
      'contact_info'
    );
    
    const contactResponse = `🏛️ *Хабаровская краевая филармония*

📞 *Контактная информация:*
🎫 Касса: +7 (4212) 31-63-68
🏛️ Администрация зала: +7 (4212) 32-59-19
💼 Отдел продаж: +7 (4212) 32-89-51

📧 Email: habfil@mail.ru
🌐 Сайт: phildv.ru

📱 *Мы в соцсетях:*
🔗 https://vk.com/phildv 
📢 https://t.me/filarmoniya_khv 

📍 *Касса работает по адресу:*
ул. Шевченко, 7`;
    
    await this.bot.sendMessage(chatId, contactResponse);
  }

  private async handleAddress(chatId: number) {
    // Записываем статистику использования кнопки
    await this.recordUserActivity(
      { chat: { id: chatId }, from: { id: chatId, username: '', first_name: '' } } as TelegramBot.Message,
      'button',
      'Адрес',
      'general',
      'address_info'
    );
    
    await this.bot.sendMessage(chatId, FAQ_RESPONSES.адрес);
  }

  private async handleWorkingHours(chatId: number) {
    await this.bot.sendMessage(chatId, FAQ_RESPONSES.время);
  }

  private sortEventsByDateTime(events: Event[]): Event[] {
    return events.sort((a, b) => {
      // Парсим дату события
      const parseDate = (dateStr: string) => {
        const months = {
          'января': '01', 'февраля': '02', 'марта': '03', 'апреля': '04',
          'мая': '05', 'июня': '06', 'июля': '07', 'августа': '08',
          'сентября': '09', 'октября': '10', 'ноября': '11', 'декабря': '12'
        };
        
        // Формат: "27 августа 2025"
        const match = dateStr.match(/(\d{1,2})\s+(\w+)\s+(\d{4})/);
        if (match) {
          const [, day, month, year] = match;
          const monthNum = months[month.toLowerCase()];
          if (monthNum) {
            return new Date(parseInt(year), parseInt(monthNum) - 1, parseInt(day));
          }
        }
        return new Date(0); // Fallback для неправильных дат
      };
      
      // Парсим время события  
      const parseTime = (timeStr: string) => {
        if (!timeStr) return 0;
        
        // Ищем первое время в формате HH:MM
        const match = timeStr.match(/(\d{1,2}):(\d{2})/);
        if (match) {
          const [, hours, minutes] = match;
          return parseInt(hours) * 60 + parseInt(minutes); // Время в минутах
        }
        
        // Ищем только часы
        const hoursMatch = timeStr.match(/(\d{1,2})\s*ч/);
        if (hoursMatch) {
          return parseInt(hoursMatch[1]) * 60;
        }
        
        return 0; // Fallback
      };
      
      const dateA = parseDate(a.date);
      const dateB = parseDate(b.date);
      
      // Сначала сортируем по дате
      if (dateA.getTime() !== dateB.getTime()) {
        return dateA.getTime() - dateB.getTime();
      }
      
      // Если даты одинаковые, сортируем по времени
      const timeA = parseTime(a.time);
      const timeB = parseTime(b.time);
      
      return timeA - timeB;
    });
  }

  private async sendEventCard(chatId: number, event: Event) {
    const shortEventCard = `🎼 **${event.title}**
${event.artist ? `🎭 ${event.artist}` : ''}
📅 ${event.date} в ${event.time}
🏛️ ${event.venue}
💎 ${event.priceRange}
${event.ageRestriction ? `🔞 ${event.ageRestriction}` : ''}

${event.ticketUrl ? `🎫 [Купить билеты](${event.ticketUrl})` : '📞 Билеты: +7 (4212) 32-29-81'}`;

    const keyboard = {
      inline_keyboard: [[
        { text: '📖 Подробнее', callback_data: `details_${event.id}` }
      ]]
    };

    await this.bot.sendMessage(chatId, shortEventCard, {
      reply_markup: keyboard,
      parse_mode: 'Markdown'
    });
  }

  private async sendDetailedEventCard(chatId: number, event: Event) {
    const detailedEventCard = `🎼 **${event.title}**
${event.artist ? `🎭 ${event.artist}` : ''}
📅 ${event.date} в ${event.time}
🏛️ ${event.venue}
💎 ${event.priceRange}
${event.ageRestriction ? `🔞 ${event.ageRestriction}` : ''}

📖 **Описание:**
${event.description}

${event.ticketUrl ? `🎫 [Купить билеты](${event.ticketUrl})` : '📞 Билеты: +7 (4212) 32-29-81'}`;

    await this.bot.sendMessage(chatId, detailedEventCard, {
      parse_mode: 'Markdown'
    });
  }

  private async handlePushkinCard(chatId: number) {
    try {
      console.log('Fetching Pushkin Card events...');
      
      // Записываем статистику использования кнопки
      await this.recordUserActivity(
        { chat: { id: chatId }, from: { id: chatId, username: '', first_name: '' } } as TelegramBot.Message,
        'button',
        'Пушкинская карта',
        'pushkin',
        'button_click'
      );
      
      // Сбрасываем контекст каскадной системы
      let userContext = this.userContexts.get(chatId);
      if (userContext && userContext.awaitingRefinement) {
        userContext.awaitingRefinement = undefined;
      }
      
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
      console.log('Fetching children events from both sheets...');
      
      // Записываем статистику использования кнопки
      await this.recordUserActivity(
        { chat: { id: chatId }, from: { id: chatId, username: '', first_name: '' } } as TelegramBot.Message,
        'button',
        'Детские мероприятия',
        'children',
        'button_click'
      );
      
      // Сбрасываем контекст каскадной системы
      let userContext = this.userContexts.get(chatId);
      if (userContext && userContext.awaitingRefinement) {
        userContext.awaitingRefinement = undefined;
      }
      
      // Получаем события из специального листа "Детские концерты"
      const childrenSheetEvents = await googleSheetsService.fetchChildrenEvents();
      console.log(`Found ${childrenSheetEvents.length} events from children sheet`);
      
      // Получаем детские события из основного репертуара
      const mainEvents = await storage.getAllEvents();
      const mainRepoChildrenEvents = mainEvents.filter(event => {
        const searchText = `${event.title} ${event.artist} ${event.description}`.toLowerCase();
        
        // Проверяем время - детские мероприятия только в 12:00
        const isRightTime = event.time === '12:00' || event.time === '12ч';
        
        // Проверяем, что это детское событие
        const isChildEvent = event.ageRestriction === '0+' || 
                           event.ageRestriction === '3+' || 
                           event.ageRestriction === '6+' || 
                           event.genre === 'детские' ||
                           searchText.includes('детск') ||
                           searchText.includes('семейн') ||
                           searchText.includes('сказк');
        
        // Логируем для отладки
        if (isChildEvent) {
          console.log(`Child event candidate: ${event.title} - time: ${event.time} - age: ${event.ageRestriction} - rightTime: ${isRightTime}`);
        }
        
        return isChildEvent && isRightTime;
      });
      console.log(`Found ${mainRepoChildrenEvents.length} children events from main repertoire`);
      
      // Объединяем результаты из обоих источников
      const allChildrenEvents = [...childrenSheetEvents, ...mainRepoChildrenEvents];
      
      // Убираем дубликаты по названию
      const uniqueEvents = allChildrenEvents.filter((event, index, self) => 
        index === self.findIndex(e => e.title === event.title && e.date === event.date)
      );
      
      console.log(`Total unique children events: ${uniqueEvents.length}`);
      
      // Сохраняем контекст пользователя
      this.userContexts.set(chatId, {
        lastQuery: 'Детские мероприятия',
        lastQueryType: 'children',
        lastResults: uniqueEvents
      });
      
      if (uniqueEvents.length === 0) {
        await this.bot.sendMessage(chatId, 
          '👶 В данный момент детских мероприятий не запланировано.\n\nСледите за обновлениями на нашем сайте phildv.ru');
        return;
      }

      // Если много событий, предлагаем уточнение
      if (uniqueEvents.length > 3) {
        await this.sendRefinementSuggestion(chatId, uniqueEvents, 'Детские мероприятия');
        return;
      }

      const responseText = `👶 **Детские мероприятия** (${uniqueEvents.length}):`;
      await this.bot.sendMessage(chatId, responseText, { parse_mode: 'Markdown' });

      // Сортируем по дате и времени перед отправкой
      const sortedEvents = this.sortEventsByDateTime(uniqueEvents);
      for (const event of sortedEvents) {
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
    
    // Общие запросы на показ концертов (без конкретики)
    const generalShowQueries = [
      'покажи концерты', 'покажите концерты', 'показать концерты',
      'покажи мероприятия', 'покажите мероприятия', 'показать мероприятия',
      'покажи программы', 'покажите программы', 'показать программы',
      'концерты', 'мероприятия', 'программы', 'репертуар'
    ];
    
    const normalizedQuery = query.toLowerCase().trim();
    
    // Проверяем точные совпадения для общих запросов
    const isGeneralShow = generalShowQueries.some(generalQuery => 
      normalizedQuery === generalQuery
    );
    
    // Проверяем запросы "показать все"
    const isShowAll = showAllQueries.some(showAll => 
      normalizedQuery === showAll || 
      normalizedQuery.includes(showAll)
    );
    
    return isShowAll || isGeneralShow;
  }

  private async sendRefinementSuggestion(chatId: number, events: Event[], originalQuery: string) {
    // Проверяем приоритетные слова в оригинальном запросе
    const priorityWords = ['спектакль', 'спектакли', 'спектаклей', 'спектакля', 'сказка', 'сказки', 'сказок', 'сказке', 'театр', 'театра', 'театру', 'геликон'];
    const hasPriorityWord = priorityWords.some(word => originalQuery.toLowerCase().includes(word));
    
    // Проверяем месяцы в запросе
    const monthMapping = {
      'январь': '01', 'января': '01', 'январе': '01',
      'февраль': '02', 'февраля': '02', 'феврале': '02',
      'март': '03', 'марта': '03', 'марте': '03',
      'апрель': '04', 'апреля': '04', 'апреле': '04',
      'май': '05', 'мая': '05', 'мае': '05',
      'июнь': '06', 'июня': '06', 'июне': '06',
      'июль': '07', 'июля': '07', 'июле': '07',
      'август': '08', 'августа': '08', 'августе': '08',
      'сентябрь': '09', 'сентября': '09', 'сентябре': '09',
      'октябрь': '10', 'октября': '10', 'октябре': '10',
      'ноябрь': '11', 'ноября': '11', 'ноябре': '11',
      'декабрь': '12', 'декабря': '12', 'декабре': '12'
    };
    
    let targetMonth = '';
    Object.keys(monthMapping).forEach(month => {
      if (originalQuery.toLowerCase().includes(month)) {
        targetMonth = monthMapping[month];
      }
    });
    
    // Фильтруем события по приоритетным словам
    let filteredEvents = events;
    if (hasPriorityWord) {
      // Показываем только театральные события для театральных запросов
      filteredEvents = events.filter(event => {
        const isTheatrical = event.venue?.toLowerCase().includes('геликон') || 
          event.title?.toLowerCase().includes('геликон') ||
          event.title?.toLowerCase().includes('спектакль') ||
          event.description?.toLowerCase().includes('спектакль') ||
          event.description?.toLowerCase().includes('сказка') ||
          event.description?.toLowerCase().includes('театр');
        
        // Исключаем рок-события для театральных запросов
        const isRockEvent = event.genre?.toLowerCase().includes('рок') ||
          event.title?.toLowerCase().includes('рок') ||
          event.description?.toLowerCase().includes('рок-музыка') ||
          event.description?.toLowerCase().includes('rock');
        
        return isTheatrical && !isRockEvent;
      });
    }
    
    // Дополнительная фильтрация по месяцу
    if (targetMonth) {
      filteredEvents = filteredEvents.filter(event => {
        const eventDate = event.date.toLowerCase();
        // Ищем месяц в формате русского названия
        const monthNames = {
          '01': 'января', '02': 'февраля', '03': 'марта', '04': 'апреля',
          '05': 'мая', '06': 'июня', '07': 'июля', '08': 'августа',
          '09': 'сентября', '10': 'октября', '11': 'ноября', '12': 'декабря'
        };
        const monthName = monthNames[targetMonth];
        return monthName && eventDate.includes(monthName);
      });
    }

    // КАСКАДНАЯ СИСТЕМА УТОЧНЕНИЙ
    // Проверяем наличие месяца в запросе
    const hasMonthWord = Object.keys(monthMapping).some(month => originalQuery.toLowerCase().includes(month));
    
    // Этап 1: Если месяц не указан, предлагаем выбрать месяц
    if (!hasMonthWord) {
      console.log('Stage 1: No month word detected, analyzing available months...');
      
      // Анализируем доступные месяцы
      const eventMonths = new Set();
      const monthNames = {
        '01': 'январь', '02': 'февраль', '03': 'март', '04': 'апрель',
        '05': 'май', '06': 'июнь', '07': 'июль', '08': 'август',
        '09': 'сентябрь', '10': 'октябрь', '11': 'ноябрь', '12': 'декабрь'
      };
      
      filteredEvents.forEach(event => {
        // Парсим даты в формате "27 августа 2025"
        const russianMonths = {
          'января': 'январь', 'февраля': 'февраль', 'марта': 'март', 'апреля': 'апрель',
          'мая': 'май', 'июня': 'июнь', 'июля': 'июль', 'августа': 'август',
          'сентября': 'сентябрь', 'октября': 'октябрь', 'ноября': 'ноябрь', 'декабря': 'декабрь'
        };
        
        const dateStr = event.date.toLowerCase();
        Object.keys(russianMonths).forEach(monthKey => {
          if (dateStr.includes(monthKey)) {
            const monthName = russianMonths[monthKey];
            eventMonths.add(monthName);
            console.log(`Found event in month: ${monthName} (${event.title})`);
          }
        });
      });
      
      const availableMonths = Array.from(eventMonths).sort();
      console.log(`Available months: ${availableMonths.join(', ')} (count: ${availableMonths.length})`);
      
      if (availableMonths.length > 1) {
        let message = `Найдено ${filteredEvents.length} мероприятий по запросу "${originalQuery}".\n\n`;
        message += '📅 **В каком месяце Вас интересуют мероприятия?**\n\n';
        
        availableMonths.forEach(month => {
          const monthEvents = filteredEvents.filter(event => {
            const dateStr = event.date.toLowerCase();
            const monthVariations = {
              'январь': ['января'], 'февраль': ['февраля'], 'март': ['марта'], 'апрель': ['апреля'],
              'май': ['мая'], 'июнь': ['июня'], 'июль': ['июля'], 'август': ['августа'],
              'сентябрь': ['сентября'], 'октябрь': ['октября'], 'ноябрь': ['ноября'], 'декабрь': ['декабря']
            };
            
            const variations = monthVariations[month] || [];
            return variations.some(variation => dateStr.includes(variation));
          });
          message += `• **${month.charAt(0).toUpperCase() + month.slice(1)}** (${monthEvents.length} мероприятий)\n`;
        });
        
        message += '\n💡 Напишите или скажите месяц, например: "июль", "август", "сентябрь" или "все"';
        
        // Сохраняем контекст ожидания выбора месяца
        if (!this.userContexts.has(chatId)) {
          this.userContexts.set(chatId, {});
        }
        const userContext = this.userContexts.get(chatId)!;
        userContext.awaitingRefinement = {
          stage: 'month',
          originalQuery: originalQuery,
          events: filteredEvents
        };
        
        await this.bot.sendMessage(chatId, message, { parse_mode: 'Markdown' });
        return;
      }
    }
    
    // Этап 2: Если месяц указан, но жанр не указан, предлагаем выбрать жанр
    if (hasMonthWord || targetMonth) {
      const uniqueGenres = filteredEvents
        .map(e => e.genre)
        .filter((genre, i, arr) => genre && genre !== 'Концерт' && arr.indexOf(genre) === i);
      
      if (uniqueGenres.length > 1) {
        let message = `Найдено ${filteredEvents.length} мероприятий`;
        if (targetMonth) {
          const monthName = Object.keys(monthMapping).find(key => monthMapping[key] === targetMonth);
          message += ` в ${monthName}`;
        }
        message += `.\n\n🎵 **Какой жанр Вас интересует?**\n\n`;
        
        uniqueGenres.forEach(genre => {
          const genreEvents = filteredEvents.filter(event => event.genre === genre);
          message += `• **${genre}** (${genreEvents.length} мероприятий)\n`;
        });
        
        message += '\n💡 Напишите или скажите жанр, например: "Классическая музыка", "Джаз", "Рок" или "все"';
        
        // Сохраняем контекст ожидания выбора жанра
        if (!this.userContexts.has(chatId)) {
          this.userContexts.set(chatId, {});
        }
        const userContext = this.userContexts.get(chatId)!;
        userContext.awaitingRefinement = {
          stage: 'genre',
          originalQuery: originalQuery,
          events: filteredEvents
        };
        
        await this.bot.sendMessage(chatId, message, { parse_mode: 'Markdown' });
        return;
      }
    }
    
    // Этап 3: Если месяц и жанр указаны (или доступен только один вариант), показываем события
    if (filteredEvents.length > 0) {
      console.log(`Showing ${filteredEvents.length} filtered events for cascading refinement`);
      
      let message = `🎭 **Найденные мероприятия`;
      if (targetMonth) {
        const monthName = Object.keys(monthMapping).find(key => monthMapping[key] === targetMonth);
        message += ` в ${monthName}`;
      }
      message += `:**\n\n`;
      
      await this.bot.sendMessage(chatId, message, { parse_mode: 'Markdown' });
      
      for (const event of filteredEvents) {
        await this.sendEventCard(chatId, event);
      }
    } else {
      await this.bot.sendMessage(chatId, 'К сожалению, по вашему запросу мероприятий не найдено. Попробуйте изменить критерии поиска.');
    }
  }

  private async handleRestart(chatId: number) {
    console.log('Restarting dialog for user:', chatId);
    
    // Записываем статистику использования кнопки
    await this.recordUserActivity(
      { chat: { id: chatId }, from: { id: chatId, username: '', first_name: '' } } as TelegramBot.Message,
      'button',
      'Начало',
      'general',
      'restart'
    );
    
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

✨ Ваш персональный консультант по культурным событиям:

🎼 Классическая музыка — симфонические концерты ДВАСО
🎸 Современные программы — рок, джаз, кроссовер  
🌟 Семейные события — детские программы и спектакли
🎯 Пушкинская карта — льготные билеты для молодежи

Найдите свой идеальный вечер в филармонии!
Напишите жанр или используйте меню ниже ⬇️`;

    const options = {
      reply_markup: {
        keyboard: [
          [{ text: '🎼 Найти концерты' }, { text: '💬 Связаться с нами' }],
          [{ text: '⏰ Время работы' }, { text: '🏛️ Адрес зала' }],
          [{ text: '🎵 Задать вопрос о музыке' }, { text: '↺ Главное меню' }],
          [{ text: '🎯 Пушкинская карта' }, { text: '🌟 Для детей' }]
        ],
        resize_keyboard: true,
        one_time_keyboard: false
      }
    };

    await this.bot.sendMessage(chatId, welcomeMessage, options);
    console.log('Dialog restarted successfully for user:', chatId);
  }

  // Функция для нечеткого поиска коллективов
  private checkCollectiveSynonyms(searchText: string, keywords: string[]): boolean {
    const collectiveSynonyms = {
      // Симфонический оркестр
      'symphony': ['симфонический', 'дальневосточный', 'академический', 'двасо', 'симфония', 'симфонии'],
      // Русский оркестр народных инструментов
      'folk': ['орни', 'русский', 'народных', 'инструментов', 'народники', 'фольклор', 'народная'],
      // Хоровая капелла
      'choir': ['хоровая', 'капелла', 'хор', 'вокал', 'пение', 'певцы', 'хору', 'хора'],
      // Театр Геликон
      'theater': ['геликон', 'театр', 'спектакль', 'драма', 'комедия', 'театра', 'театральный'],
      // Ансамбль Глория
      'gloria': ['глория', 'глори', 'гвори', 'гвория'],
      // Исполнители и солисты
      'soloists': ['солист', 'солисты', 'исполнитель', 'исполнители', 'артист', 'артисты', 'музыкант', 'музыканты'],
      // Камерные ансамбли
      'chamber': ['дуэт', 'трио', 'квартет', 'квинтет', 'секстет', 'септет', 'октет', 'нонет', 'ансамбль']
    };
    
    // Проверяем совпадения по группам синонимов
    for (const [group, synonyms] of Object.entries(collectiveSynonyms)) {
      const hasKeywordFromGroup = keywords.some(keyword => 
        synonyms.includes(keyword.toLowerCase())
      );
      
      if (hasKeywordFromGroup) {
        // Если в запросе есть ключевое слово из группы, проверяем совпадение в тексте
        const textMatchesGroup = synonyms.some(synonym => 
          searchText.includes(synonym.toLowerCase())
        );
        
        if (textMatchesGroup) {
          console.log(`Collective synonym match found: ${group} - keyword: ${keywords.join(', ')}`);
          return true;
        }
      }
    }
    
    // Дополнительная проверка для конкретных исполнителей
    const artistNames = [
      'давыдова', 'николаева', 'русу', 'игонина', 'шматок', 'коростелёва', 'веретенников',
      'кунцевич', 'плотникова', 'исаченко', 'шомина', 'гренадёров', 'латкин', 'мамедов'
    ];
    
    const hasArtistKeyword = keywords.some(keyword => 
      artistNames.includes(keyword.toLowerCase())
    );
    
    if (hasArtistKeyword) {
      const textMatchesArtist = artistNames.some(artist => 
        searchText.includes(artist.toLowerCase())
      );
      
      if (textMatchesArtist) {
        console.log(`Artist name match found: ${keywords.join(', ')}`);
        return true;
      }
    }
    
    return false;
  }

  private findBestCollectiveMatch(query: string): string | null {
    const lowerQuery = query.toLowerCase();
    
    // Точные совпадения и близкие варианты - сначала более длинные фразы
    const collectiveVariants = {
      // ОРНИ - русский оркестр народных инструментов (более длинные фразы первыми)
      'русский оркестр народных инструментов': 'русский оркестр',
      'оркестр народных инструментов': 'русский оркестр',
      'русский оркестр': 'русский оркестр', 
      'народный оркестр': 'русский оркестр',
      'орни': 'русский оркестр',
      'народная музыка': 'русский оркестр',
      'народные мелодии': 'русский оркестр',
      'фольклор': 'русский оркестр',
      'народные инструменты': 'русский оркестр',
      
      // ДВАСО - дальневосточный академический симфонический оркестр  
      'двасо': 'дальневосточный академический симфонический',
      'дальневосточный': 'дальневосточный академический симфонический',
      'симфонический': 'дальневосточный академический симфонический',
      'симфонический оркестр': 'дальневосточный академический симфонический',
      'академический': 'дальневосточный академический симфонический',
      'академический оркестр': 'дальневосточный академический симфонический',
      'дальневосточный академический симфонический оркестр': 'дальневосточный академический симфонический',
      'дальневосточный симфонический оркестр': 'дальневосточный академический симфонический',
      'академический симфонический оркестр': 'дальневосточный академический симфонический',
      'симфония': 'дальневосточный академический симфонический',
      'симфоническая музыка': 'дальневосточный академический симфонический',
      'классическая симфония': 'дальневосточный академический симфонический',
      'большой оркестр': 'дальневосточный академический симфонический',
      'филармонический оркестр': 'дальневосточный академический симфонический',
      
      // Хоровая капелла
      'хоровая капелла': 'хоровая капелла',
      'капелла': 'хоровая капелла',
      'хор': 'хоровая капелла',
      'хоровая': 'хоровая капелла',
      
      // Филармонический театр "Геликон" - поиск по конкретным словам
      'геликон': 'геликон',
      'филармонический театр': 'геликон',
      'филармонический театр геликон': 'геликон',
      'театр геликон': 'геликон',
      'театр филармонии': 'геликон',
      'спектакль': 'спектакль',
      'спектакли': 'спектакль',
      'театр': 'театр',
      'театральный': 'театр',
      'драма': 'драма',
      'постановка': 'постановка',
      'премьера': 'премьера',
      'театральная постановка': 'постановка',
      'музыкальный спектакль': 'спектакль',
      'драматический спектакль': 'спектакль',
      'комедия': 'комедия',
      'театральная пьеса': 'спектакль',
      'сценическое искусство': 'театр',
      'актерская игра': 'театр',
      'режиссерская работа': 'театр',
      'театральная труппа': 'театр',
      
      // Исполнители - основные артисты
      'плотникова': 'плотникова',
      'ирина плотникова': 'плотникова',
      'плотникова ирина': 'плотникова',
      'глория': 'глория',
      'ансамбль глория': 'глория',
      'камерной музыки глория': 'глория',
      
      // Новые артисты из Google Sheets
      'давыдова': 'давыдова',
      'юлия давыдова': 'давыдова',
      'давыдова юлия': 'давыдова',
      'юля давыдова': 'давыдова',
      'николаева': 'николаева',
      'юлия николаева': 'николаева',
      'николаева юлия': 'николаева',
      'юля николаева': 'николаева',
      'русу': 'русу',
      'ирина русу': 'русу',
      'русу ирина': 'русу',
      'игонина': 'игонина',
      'дарья игонина': 'игонина',
      'игонина дарья': 'игонина',
      'даша игонина': 'игонина',
      'шматок': 'шматок',
      'алина шматок': 'шматок',
      'шматок алина': 'шматок',
      'коростелёва': 'коростелёва',
      'коростелева': 'коростелёва',
      'виктория коростелёва': 'коростелёва',
      'коростелёва виктория': 'коростелёва',
      'вика коростелёва': 'коростелёва',
      'веретенников': 'веретенников',
      'александр веретенников': 'веретенников',
      'веретенников александр': 'веретенников',
      'саша веретенников': 'веретенников',
      'затеев': 'затеев',
      'анатолий затеев': 'затеев',
      'затеев анатолий': 'затеев',
      'толя затеев': 'затеев',
      'шниткин': 'шниткин',
      'антон шниткин': 'шниткин',
      'шниткин антон': 'шниткин',
      'мисевич': 'мисевич',
      'вячеслав мисевич': 'мисевич',
      'мисевич вячеслав': 'мисевич',
      'слава мисевич': 'мисевич',
      'завода': 'завода',
      'галина завода': 'завода',
      'завода галина': 'завода',
      'захаров': 'захаров',
      'василий захаров': 'захаров',
      'захаров василий': 'захаров',
      'вася захаров': 'захаров',
      'кунцевич': 'кунцевич',
      'марина кунцевич': 'кунцевич',
      'кунцевич марина': 'кунцевич',
      'бухарова': 'бухарова',
      'ольга бухарова': 'бухарова',
      'бухарова ольга': 'бухарова',
      
      // Возможные неправильные транскрипции и написания
      'плотникава': 'плотникова',
      'плотникова': 'плотникова',
      'плотникаво': 'плотникова',
      'плотникова': 'плотникова',
      'плотникавы': 'плотникова',
      'плотникове': 'плотникова',
      'глрория': 'глория',
      'глариа': 'глория',
      'гларія': 'глория',
      'глория': 'глория',
      'глариа': 'глория',
      'глория': 'глория',
      // Голосовые ошибки для "Глория"
      'гвория': 'глория',
      'гвори': 'глория',
      'гворя': 'глория',
      'гвория': 'глория',
      'гвори': 'глория',
      'гворие': 'глория',
      'гвария': 'глория',
      'гвари': 'глория',
      'гварие': 'глория',
      'гварий': 'глория',
      'давыдава': 'давыдова',
      'давыдова': 'давыдова',
      'давыдав': 'давыдова',
      'давыдова': 'давыдова',
      'давыдове': 'давыдова',
      'давыдови': 'давыдова',
      'николаева': 'николаева',
      'николаиво': 'николаева',
      'николаева': 'николаева',
      'николяева': 'николаева',
      'николаиво': 'николаева',
      'николаеву': 'николаева',
      'русу': 'русу',
      'русо': 'русу',
      'русю': 'русу',
      'игонина': 'игонина',
      'игонино': 'игонина',
      'иганина': 'игонина',
      'игонина': 'игонина',
      'игонино': 'игонина',
      'игонину': 'игонина',
      'шматок': 'шматок',
      'шматак': 'шматок',
      'шматок': 'шматок',
      'шматко': 'шматок',
      'шматока': 'шматок',
      'шматоко': 'шматок',
      'коростелёва': 'коростелёва',
      'коростелева': 'коростелёва',
      'коростелова': 'коростелёва',
      'каростелёва': 'коростелёва',
      'коростелёву': 'коростелёва',
      'коростелёвы': 'коростелёва',
      'веретенников': 'веретенников',
      'веретенникав': 'веретенников',
      'веретеников': 'веретенников',
      'веретенникав': 'веретенников',
      'веретенникова': 'веретенников',
      'веретенникову': 'веретенников',
      'затеев': 'затеев',
      'затеева': 'затеев',
      'затеив': 'затеев',
      'затеева': 'затеев',
      'затееву': 'затеев',
      'затеевы': 'затеев',
      'шниткин': 'шниткин',
      'шниткин': 'шниткин',
      'шницкин': 'шниткин',
      'шниткина': 'шниткин',
      'шниткину': 'шниткин',
      'шниткины': 'шниткин',
      'мисевич': 'мисевич',
      'мисевич': 'мисевич',
      'мисевич': 'мисевич',
      'мисевича': 'мисевич',
      'мисевичи': 'мисевич',
      'мисевичу': 'мисевич',
      'завода': 'завода',
      'завода': 'завода',
      'завада': 'завода',
      'завода': 'завода',
      'заводу': 'завода',
      'заводы': 'завода',
      'захаров': 'захаров',
      'захарав': 'захаров',
      'захарова': 'захаров',
      'захарав': 'захаров',
      'захарову': 'захаров',
      'захаровы': 'захаров',
      'кунцевич': 'кунцевич',
      'кунцевич': 'кунцевич',
      'кунцевич': 'кунцевич',
      'кунцевича': 'кунцевич',
      'концевич': 'кунцевич',
      'кунцевича': 'кунцевич',
      'кунцевич': 'кунцевич',
      'кунцевичь': 'кунцевич',
      'кунцович': 'кунцевич',
      'кунцевич': 'кунцевич',
      'кунцевич': 'кунцевич',
      'кунцевич': 'кунцевич',
      'концевич': 'кунцевич',
      'кунцевич': 'кунцевич',
      'кунцевич': 'кунцевич',
      'кунцевич': 'кунцевич',
      'кунцевич': 'кунцевич',
      'бухарова': 'бухарова',
      'бухарава': 'бухарова',
      'бухарова': 'бухарова',
      'бухарава': 'бухарова',
      'бухарову': 'бухарова',
      'бухаровы': 'бухарова',
      
      // Дополнительные опечатки для Кунцевич (голосовое распознавание)
      'кунцевич': 'кунцевич',
      'концевич': 'кунцевич',
      'концович': 'кунцевич',
      'кунцович': 'кунцевич',
      'кунцевич': 'кунцевич',
      'кунцевичь': 'кунцевич',
      'кунцевича': 'кунцевич',
      'кунцевичу': 'кунцевич',
      'кунцевичи': 'кунцевич',
      'кунцевичём': 'кунцевич',
      'кунцевичом': 'кунцевич',
      'кунцевичей': 'кунцевич',
      'кунцевичах': 'кунцевич',
      'кунцевичами': 'кунцевич',
      'кунцевичам': 'кунцевич',
      'кунцевичав': 'кунцевич',
      'кунцевичов': 'кунцевич',
      'кунцевичык': 'кунцевич',
      'кунцевичь': 'кунцевич',
      'концевич': 'кунцевич',
      'концевича': 'кунцевич',
      'концевичу': 'кунцевич',
      'концевичи': 'кунцевич',
      'концевичь': 'кунцевич',
      'концевичом': 'кунцевич',
      'концевичей': 'кунцевич',
      'концевичах': 'кунцевич',
      'концевичами': 'кунцевич',
      'концевичам': 'кунцевич',
      'концевичав': 'кунцевич',
      'концевичов': 'кунцевич',
      'концевичык': 'кунцевич',
      'концевичё': 'кунцевич',
      'концевичё': 'кунцевич',
      'концович': 'кунцевич',
      'концовича': 'кунцевич',
      'концовичу': 'кунцевич',
      'концовичи': 'кунцевич',
      'концовичь': 'кунцевич',
      'концовичом': 'кунцевич',
      'концовичей': 'кунцевич',
      'концовичах': 'кунцевич',
      'концовичами': 'кунцевич',
      'концовичам': 'кунцевич',
      'концовичав': 'кунцевич',
      'концовичов': 'кунцевич',
      'концовичык': 'кунцевич',
      'концовичё': 'кунцевич',
      'кунцович': 'кунцевич',
      'кунцовича': 'кунцевич',
      'кунцовичу': 'кунцевич',
      'кунцовичи': 'кунцевич',
      'кунцовичь': 'кунцевич',
      'кунцовичом': 'кунцевич',
      'кунцовичей': 'кунцевич',
      'кунцовичах': 'кунцевич',
      'кунцовичами': 'кунцевич',
      'кунцовичам': 'кунцевич',
      'кунцовичав': 'кунцевич',
      'кунцовичов': 'кунцевич',
      'кунцовичык': 'кунцевич',
      'кунцовичё': 'кунцевич',
      
      // Кроссовер и программы (включая неточное распознавание)
      'кроссовер': 'стиле кроссовер',
      'кросовер': 'стиле кроссовер',
      'crossover': 'стиле кроссовер',
      'красавер': 'стиле кроссовер',
      'красовер': 'стиле кроссовер',
      'красэвер': 'стиле кроссовер',
      'кросавер': 'стиле кроссовер',
      'кросэвер': 'стиле кроссовер',
      'красовэр': 'стиле кроссовер',
      'кроссавер': 'стиле кроссовер',
      'в стиле кроссовер': 'стиле кроссовер',
      'стиль кроссовер': 'стиле кроссовер',  
      'николаева': 'николаева',
      'юлия николаева': 'николаева',
      'русу': 'русу',
      'ирина русу': 'русу'
    };
    
    // Проверяем точные совпадения
    for (const [variant, canonical] of Object.entries(collectiveVariants)) {
      if (lowerQuery.includes(variant)) {
        console.log(`Exact collective match: "${variant}" -> "${canonical}"`);
        return canonical;
      }
    }
    
    // Нечеткий поиск для частичных совпадений (более строгий)
    for (const [variant, canonical] of Object.entries(collectiveVariants)) {
      const words = variant.split(' ');
      // Требуем совпадения минимум 2 слов для нечеткого поиска
      // Исключаем общие слова как "музыка" из нечеткого поиска
      const excludeWords = ['музыка', 'оркестр'];
      const significantWords = words.filter(word => word.length > 3 && !excludeWords.includes(word));
      
      if (words.length > 1 && significantWords.length > 0) {
        const matchedWords = significantWords.filter(word => lowerQuery.includes(word));
        // Для нечеткого поиска требуем 2+ значимых слова или 50%+ совпадений
        if (matchedWords.length >= 2 || (matchedWords.length / significantWords.length) >= 0.5) {
          console.log(`Fuzzy collective match: "${variant}" -> "${canonical}" (matched words: ${matchedWords.join(', ')})`);
          return canonical;
        }
      }
    }
    
    return null;
  }

  private expandQueryWithSynonyms(query: string): string {
    // Сначала проверяем коллективы с нечетким поиском
    const collectiveMatch = this.findBestCollectiveMatch(query);
    if (collectiveMatch) {
      return collectiveMatch;
    }
    
    // Простая система синонимов без дублирующих ключей
    const synonyms = new Map([
      // Временные запросы  
      ['сегодня концерт', 'сегодня'],
      ['завтра концерт', 'завтра'],
      ['на выходных', 'выходные'],
      ['в выходные', 'выходные'],
      
      // Билетные фразы для составных запросов
      ['купить билет', 'билеты'],
      ['заказать билет', 'билеты'],
      ['цена билета', 'билеты'],
      ['стоимость билетов', 'билеты'],
      
      // Поисковые фразы
      ['найти концерт', 'поиск'],
      ['что есть', 'поиск'],
      ['что идет', 'поиск'],
      ['посмотреть программу', 'программа'],
      ['узнать расписание', 'расписание'],
      
      // Детские
      ['детские мероприятия', 'детские'],
      ['для детей', 'детские'],
      ['детское', 'детские'],
      
      // Рок музыка и поджанры
      ['рок музыка', 'рок'],
      ['рок-музыка', 'рок'],
      ['роковая музыка', 'рок'],
      ['рок концерт', 'рок'],
      ['рок-концерт', 'рок'],
      ['рок-группа', 'рок'],
      ['рок-хиты', 'рок'],
      ['классика рока', 'рок'],
      ['рок классика', 'рок'],
      ['металл', 'рок'],
      ['метал', 'рок'],
      ['металлика', 'рок'],
      ['металлика концерт', 'рок'],
      ['хэви метал', 'рок'],
      ['heavy metal', 'рок'],
      ['хард рок', 'рок'],
      ['hard rock', 'рок'],
      ['панк', 'рок'],
      ['панк-рок', 'рок'],
      ['punk', 'рок'],
      ['альтернатива', 'рок'],
      ['alternative', 'рок'],
      ['гранж', 'рок'],
      ['grunge', 'рок'],
      ['поп-рок', 'рок'],
      ['pop rock', 'рок'],
      ['queen', 'рок'],
      ['квин', 'рок'],
      ['битлз', 'рок'],
      ['beatles', 'рок'],
      ['нирвана', 'рок'],
      ['nirvana', 'рок'],
      ['рамштайн', 'рок'],
      ['rammstein', 'рок'],
      ['бон джови', 'рок'],
      ['bon jovi', 'рок'],
      ['лед зеппелин', 'рок'],
      ['led zeppelin', 'рок'],
      ['роллинг стоунз', 'рок'],
      ['rolling stones', 'рок'],
      ['король и шут', 'рок'],
      ['дискотека 90-х', 'рок'],
      ['дискотека девяностых', 'рок'],
      ['90-е', 'рок'],
      ['девяностые', 'рок'],
      
      // Джаз и поджанры
      ['джаз музыка', 'джаз'],
      ['джазовая музыка', 'джаз'],
      ['джазовый концерт', 'джаз'],
      ['джаз-концерт', 'джаз'],
      ['джазовые стандарты', 'джаз'],
      ['джаз-группа', 'джаз'],
      ['джаз-ансамбль', 'джаз'],
      ['джаз-оркестр', 'джаз'],
      ['блюз', 'джаз'],
      ['блюзовая музыка', 'джаз'],
      ['blues', 'джаз'],
      ['свинг', 'джаз'],
      ['swing', 'джаз'],
      ['бибоп', 'джаз'],
      ['bebop', 'джаз'],
      ['фьюжн', 'джаз'],
      ['fusion', 'джаз'],
      ['смут джаз', 'джаз'],
      ['smooth jazz', 'джаз'],
      ['кул джаз', 'джаз'],
      ['cool jazz', 'джаз'],
      ['хард боп', 'джаз'],
      ['hard bop', 'джаз'],
      ['модерн джаз', 'джаз'],
      ['modern jazz', 'джаз'],
      ['фри джаз', 'джаз'],
      ['free jazz', 'джаз'],
      ['латин джаз', 'джаз'],
      ['latin jazz', 'джаз'],
      ['афро джаз', 'джаз'],
      ['afro jazz', 'джаз'],
      ['соул', 'джаз'],
      ['soul', 'джаз'],
      ['фанк', 'джаз'],
      ['funk', 'джаз'],
      ['джазовая импровизация', 'джаз'],
      ['джазовый вокал', 'джаз'],
      ['инструментальный джаз', 'джаз'],
      
      // Театральные жанры и спектакли (исправлено)
      ['спектакль', 'спектакль'],
      ['спектакли', 'спектакль'], 
      ['театр', 'театр'],
      ['театральный', 'театр'],
      ['театральная постановка', 'спектакль'],
      ['театральное представление', 'спектакль'],
      ['геликон', 'геликон'],
      ['филармонический театр', 'геликон'],
      ['филармонический театр геликон', 'геликон'],
      ['театр геликон', 'геликон'],
      ['драма', 'драма'],
      ['драматический спектакль', 'спектакль'],
      ['музыкальный спектакль', 'спектакль'],
      ['комедия', 'комедия'],
      ['постановка', 'постановка'],
      ['театральная пьеса', 'спектакль'],
      ['сценическое искусство', 'театр'],
      ['актерская игра', 'театр'],
      ['режиссерская работа', 'театр'],
      ['театральная труппа', 'театр'],
      ['премьера', 'премьера'],
      ['спектакль геликон', 'геликон'],
      ['театр филармонии', 'геликон'],
      
      // Другие жанры
      ['классическая музыка', 'классическая'],
      ['камерная музыка', 'камерная музыка'],
      ['камерная', 'камерная музыка'],
      ['камерное', 'камерная музыка'],
      ['камерные', 'камерная музыка'],
      ['камерный', 'камерная музыка'],
      ['трио', 'камерная музыка'],
      ['дуэт', 'камерная музыка'],
      ['квартет', 'камерная музыка'],
      ['квинтет', 'камерная музыка'],
      ['секстет', 'камерная музыка'],
      ['септет', 'камерная музыка'],
      ['октет', 'камерная музыка'],
      ['нонет', 'камерная музыка'],
      ['камерные произведения', 'камерная музыка'],
      ['камерные сочинения', 'камерная музыка'],
      ['хоровая музыка', 'хоровая'],
      ['поп музыка', 'поп'],
      ['популярная музыка', 'поп'],
      ['эстрада', 'поп'],
      ['эстрадная музыка', 'поп'],
      
      // Кроссовер и его вариации (включая неточное распознавание речи)
      ['кроссовер', 'кроссовер'],
      ['кросовер', 'кроссовер'],
      ['кроссовэр', 'кроссовер'],
      ['кросовэр', 'кроссовер'],
      ['crossover', 'кроссовер'],
      ['кросс овер', 'кроссовер'],
      ['кросс-овер', 'кроссовер'],
      ['красавер', 'кроссовер'],  // неточное распознавание
      ['красовер', 'кроссовер'],  // неточное распознавание
      ['красэвер', 'кроссовер'],  // неточное распознавание
      ['кросавер', 'кроссовер'],  // неточное распознавание
      ['кросэвер', 'кроссовер'],  // неточное распознавание
      ['красовэр', 'кроссовер'],  // неточное распознавание
      ['кроссавер', 'кроссовер'], // неточное распознавание
      ['в стиле кроссовер', 'кроссовер'],
      ['стиль кроссовер', 'кроссовер'],
      ['кроссовер стиль', 'кроссовер'],
      ['смешанный стиль', 'кроссовер'],
      ['фьюжн стиль', 'кроссовер'],
      ['современная аранжировка', 'кроссовер'],
      ['народные инструменты современно', 'кроссовер'],
      
      // Новые артисты и их возможные неправильные написания
      ['давыдова', 'давыдова'],
      ['давыдава', 'давыдова'],
      ['давыдав', 'давыдова'],
      ['юлия давыдова', 'давыдова'],
      ['юля давыдова', 'давыдова'],
      ['николаева', 'николаева'],
      ['николаиво', 'николаева'],
      ['николяева', 'николаева'],
      ['юлия николаева', 'николаева'],
      ['юля николаева', 'николаева'],
      ['игонина', 'игонина'],
      ['игонино', 'игонина'],
      ['иганина', 'игонина'],
      ['дарья игонина', 'игонина'],
      ['даша игонина', 'игонина'],
      ['шматок', 'шматок'],
      ['шматак', 'шматок'],
      ['шматко', 'шматок'],
      ['алина шматок', 'шматок'],
      ['коростелёва', 'коростелёва'],
      ['коростелева', 'коростелёва'],
      ['коростелова', 'коростелёва'],
      ['каростелёва', 'коростелёва'],
      ['виктория коростелёва', 'коростелёва'],
      ['вика коростелёва', 'коростелёва'],
      ['веретенников', 'веретенников'],
      ['веретенникав', 'веретенников'],
      ['веретеников', 'веретенников'],
      ['александр веретенников', 'веретенников'],
      ['саша веретенников', 'веретенников'],
      ['затеев', 'затеев'],
      ['затеева', 'затеев'],
      ['затеив', 'затеев'],
      ['анатолий затеев', 'затеев'],
      ['толя затеев', 'затеев'],
      ['шниткин', 'шниткин'],
      ['шницкин', 'шниткин'],
      ['шниткина', 'шниткин'],
      ['антон шниткин', 'шниткин'],
      ['мисевич', 'мисевич'],
      ['мисевича', 'мисевич'],
      ['вячеслав мисевич', 'мисевич'],
      ['слава мисевич', 'мисевич'],
      ['завода', 'завода'],
      ['завада', 'завода'],
      ['галина завода', 'завода'],
      ['захаров', 'захаров'],
      ['захарав', 'захаров'],
      ['захарова', 'захаров'],
      ['василий захаров', 'захаров'],
      ['вася захаров', 'захаров'],
      ['кунцевич', 'кунцевич'],
      ['кунцевича', 'кунцевич'],
      ['марина кунцевич', 'кунцевич'],
      ['бухарова', 'бухарова'],
      ['бухарава', 'бухарова'],
      ['ольга бухарова', 'бухарова'],
      
      // Дополнительные варианты для голосового распознавания
      ['плотникава', 'плотникова'],
      ['плотникаво', 'плотникова'],
      ['глрория', 'глория'],
      ['глариа', 'глория'],
      ['гларія', 'глория'],
      
      // ОРНИ - Русский оркестр народных инструментов
      ['орни', 'русский оркестр'],
      ['русский оркестр', 'русский оркестр'],
      ['русского оркестра', 'русский оркестр'],
      ['русском оркестре', 'русский оркестр'],
      ['русский оркестр народных инструментов', 'русский оркестр'],
      ['оркестр народных инструментов', 'русский оркестр'],
      ['народный оркестр', 'русский оркестр'],
      ['народники', 'русский оркестр'],
      ['народные инструменты', 'русский оркестр'],
      ['народная музыка', 'русский оркестр'],
      ['фольклор', 'русский оркестр'],
      ['русская народная музыка', 'русский оркестр'],
      
      // Новые исполнители из Google Sheets с обработкой опечаток
      ['русу', 'русу'],
      ['рису', 'русу'],
      ['рузу', 'русу'],
      ['руса', 'русу'],
      ['руза', 'русу'],
      ['ирина русу', 'русу'],
      ['ира русу', 'русу'],
      
      ['шомина', 'шомина'],
      ['шамина', 'шомина'],
      ['шомино', 'шомина'],
      ['шамино', 'шомина'],
      ['мария шомина', 'шомина'],
      ['маша шомина', 'шомина'],
      
      ['исаченко', 'исаченко'],
      ['исаченка', 'исаченко'],
      ['исачонко', 'исаченко'],
      ['исачинко', 'исаченко'],
      ['максим исаченко', 'исаченко'],
      ['макс исаченко', 'исаченко'],
      
      ['молчанов', 'молчанов'],
      ['молчанав', 'молчанов'],
      ['молчаноф', 'молчанов'],
      ['молчанова', 'молчанов'],
      ['сергей молчанов', 'молчанов'],
      ['сережа молчанов', 'молчанов'],
      
      ['калинин', 'калинин'],
      ['калинина', 'калинин'],
      ['калинен', 'калинин'],
      ['дмитрий калинин', 'калинин'],
      ['дима калинин', 'калинин'],
      
      ['подгайц', 'подгайц'],
      ['подгайц', 'подгайц'],
      ['подгайца', 'подгайц'],
      ['подгайце', 'подгайц'],
      ['евгений подгайц', 'подгайц'],
      ['женя подгайц', 'подгайц'],
      
      ['рихтер', 'рихтер'],
      ['рихтера', 'рихтер'],
      ['рихтер', 'рихтер'],
      ['риктер', 'рихтер'],
      ['макс рихтер', 'рихтер'],
      ['максим рихтер', 'рихтер'],
      
      ['эйнауди', 'эйнауди'],
      ['эйнауда', 'эйнауди'],
      ['эйнауды', 'эйнауди'],
      ['айнауди', 'эйнауди'],
      ['людовико эйнауди', 'эйнауди'],
      
      ['осадчий', 'осадчий'],
      ['осадчия', 'осадчий'],
      ['осадчий', 'осадчий'],
      ['осадчей', 'осадчий'],
      ['сергей осадчий', 'осадчий'],
      ['сережа осадчий', 'осадчий'],
      
      ['беретенников', 'беретенников'],
      ['беретенникав', 'беретенников'],
      ['беретенникова', 'беретенников'],
      ['беретенникав', 'беретенников'],
      ['александр беретенников', 'беретенников'],
      ['саша беретенников', 'беретенников'],
      
      // Дополнительные варианты для артистов
      ['дальний восток', 'дальний восток'],
      ['дальновосток', 'дальний восток'],
      ['дальневосточный', 'дальний восток'],
      ['госансамбль дальний восток', 'дальний восток'],
      ['ансамбль дальний восток', 'дальний восток'],
      
      ['солисты филармонии', 'солисты филармонии'],
      ['солисты', 'солисты филармонии'],
      ['творческое объединение', 'солисты филармонии'],
      ['творческое объединение солисты', 'солисты филармонии'],
      
      // Голосовые ошибки и дополнительные варианты
      ['шниткина', 'шниткин'],
      ['шницкина', 'шниткин'],
      ['шниткен', 'шниткин'],
      ['шниткину', 'шниткин']
    ]);

    let expandedQuery = query.toLowerCase().trim();
    
    // Применяем синонимы с новой Map структурой
    for (const [key, value] of synonyms) {
      if (expandedQuery.includes(key)) {
        expandedQuery = expandedQuery.replace(new RegExp(key, 'gi'), value);
        console.log(`Synonym applied: "${key}" -> "${value}"`);
        break; // Применяем только первый найденный синоним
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
      const rawTranscript = await voiceHandler.transcribeAudio(audioBuffer);
      console.log('Transcription result:', { text: rawTranscript });
      
      if (!rawTranscript.trim()) {
        await this.bot.sendMessage(chatId, 'Не удалось распознать речь. Попробуйте говорить четче, скажите заново или напишите текстом.');
        return;
      }
      
      // Очищаем от ненужных символов и пунктуации
      const transcribedText = rawTranscript.replace(/[.,!?;:""''«»()[\]{}]/g, '').trim();
      console.log('Cleaned transcription:', transcribedText);

      // Записываем статистику
      await this.recordUserActivity(msg, 'voice', transcribedText);

      // ПРИОРИТЕТ 1: Проверяем каскадный диалог уточнения (месяц/жанр)
      const userContext = this.userContexts.get(chatId);
      if (userContext?.awaitingRefinement) {
        console.log('Cascading refinement dialog is active, processing voice as dialog response');
        console.log('User context:', JSON.stringify(userContext, null, 2));
        await this.bot.sendMessage(chatId, `📝 Я услышал: "${transcribedText}"`);
        
        // Создаем объект сообщения для передачи в handleTextMessage
        const fakeMessage = {
          chat: { id: chatId },
          text: transcribedText,
          from: msg.from,
          message_id: msg.message_id || 0,
          date: msg.date || Math.floor(Date.now() / 1000)
        } as TelegramBot.Message;
        
        await this.handleTextMessage(fakeMessage);
        return;
      }
      
      // ПРИОРИТЕТ 2: Проверяем активный диалог с музыкальными вопросами
      if (userContext?.musicQuestions?.isActive) {
        console.log('Music question dialog is active, processing voice as music question');
        await this.bot.sendMessage(chatId, `📝 Я услышал: "${transcribedText}"`);
        await this.handleMusicQuestionAnswer(chatId, transcribedText);
        return;
      }

      // Специальная обработка для основных команд бота
      const lowerText = transcribedText.toLowerCase();
      
      // Детские мероприятия (только если не в активном диалоге)
      // Но исключаем фразы, которые могут быть музыкальными вопросами
      const childrenKeywords = ['детские', 'детям', 'малыши', 'дошкольники', 'школьники', 'ребенок', 'детское', 'детские мероприятия', 'детские концерты'];
      const musicQuestionIndicators = ['сколько', 'когда', 'где', 'как', 'что', 'кто', 'почему', 'зачем', 'был', 'было', 'были', 'композитор', 'музыкант', 'произведение'];
      
      const hasChildrenKeyword = childrenKeywords.some(keyword => lowerText.includes(keyword));
      const isMusicQuestion = musicQuestionIndicators.some(indicator => lowerText.includes(indicator));
      
      // Если есть детские ключевые слова, но это похоже на музыкальный вопрос, не перенаправляем
      if (hasChildrenKeyword && !isMusicQuestion) {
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
      
      // Проверяем составные запросы с билетами - передаем сразу в поиск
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
        // Передаем управление основному обработчику текста для поиска
        const fakeTextMessage = {
          chat: { id: chatId },
          text: transcribedText,
          message_id: msg.message_id || 0,
          date: msg.date || Math.floor(Date.now() / 1000)
        };
        await this.handleTextMessage(fakeTextMessage as TelegramBot.Message);
        return;
      } else if (hasTickets) {
        console.log('Tickets detected in voice, redirecting to search');
        await this.bot.sendMessage(chatId, `📝 Я услышал: "${transcribedText}"`);
        // Передаем управление основному обработчику текста для поиска
        const fakeTextMessage = {
          chat: { id: chatId },
          text: transcribedText,
          message_id: msg.message_id || 0,
          date: msg.date || Math.floor(Date.now() / 1000)
        };
        await this.handleTextMessage(fakeTextMessage as TelegramBot.Message);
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

      // Записываем статистику
      await this.recordUserActivity(msg, 'video_note', transcribedText);

      // ПРИОРИТЕТ: Проверяем активный диалог с музыкальными вопросами
      const userContext = this.userContexts.get(chatId);
      if (userContext?.musicQuestions?.isActive) {
        console.log('Music question dialog is active, processing video note as music question');
        await this.bot.sendMessage(chatId, `📝 Я услышал: "${transcribedText}"`);
        await this.handleMusicQuestionAnswer(chatId, transcribedText);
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
    try {
      const totalUsers = this.userIds.size;
      const activeContexts = this.userContexts.size;
      
      // Получаем детальную статистику из базы данных
      const dbStats = await statsService.getAdminStats();
      
      const stats = `📊 **Статистика бота:**

👥 Всего пользователей: ${totalUsers}
💬 Активных диалогов: ${activeContexts}
🤖 Статус: Работает
⏰ Время работы: ${new Date().toLocaleString('ru-RU')}

📊 **Статистика из базы данных:**
📝 Всего взаимодействий: ${dbStats.totalInteractions}
👤 Уникальных пользователей: ${dbStats.uniqueUsers}
🔍 Поисковых запросов: ${dbStats.searchQueries}
🎵 Музыкальных консультаций: ${dbStats.musicConsultations}
📢 Активных пользователей за 24ч: ${dbStats.activeUsersToday}

📈 **Типы сообщений:**
💬 Текстовые: ${dbStats.messageTypes.text || 0}
🎤 Голосовые: ${dbStats.messageTypes.voice || 0}
🎥 Видео: ${dbStats.messageTypes.video_note || 0}
🔘 Кнопки: ${dbStats.messageTypes.button || 0}

📝 **Админские команды:**
/admin_broadcast <текст> - Рассылка всем
/admin_stats - Статистика
/admin_maintenance_on - Режим техобслуживания
/admin_maintenance_off - Отключить техобслуживание

🌐 **API доступ:**
📊 GET /api/stats - Общая статистика
📈 GET /api/stats/admin - Расширенная статистика`;

      await this.bot.sendMessage(adminChatId, stats, { parse_mode: 'Markdown' });
    } catch (error) {
      console.error('Error getting admin stats:', error);
      await this.bot.sendMessage(adminChatId, 'Ошибка при получении статистики из базы данных');
    }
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

  // Методы для обработки музыкальных вопросов
  private async handleMusicQuestion(chatId: number) {
    // Записываем статистику использования кнопки
    await this.recordUserActivity(
      { chat: { id: chatId }, from: { id: chatId, username: '', first_name: '' } } as TelegramBot.Message,
      'button',
      'Задать вопрос о музыке',
      'music',
      'music_consultation'
    );
    
    if (!openRouterService.isAvailable()) {
      await this.bot.sendMessage(chatId, 
        'К сожалению, сервис музыкальных консультаций временно недоступен. Попробуйте позже или свяжитесь с нашим оператором.');
      return;
    }

    // Получаем или создаем контекст пользователя
    let userContext = this.userContexts.get(chatId);
    if (!userContext) {
      userContext = {};
      this.userContexts.set(chatId, userContext);
    }

    // Инициализируем лимит вопросов о музыке
    if (!userContext.musicQuestions) {
      userContext.musicQuestions = {
        count: 3,
        used: 0,
        isActive: false
      };
    }

    const { count, used } = userContext.musicQuestions;
    const remaining = count - used;

    if (remaining <= 0) {
      await this.bot.sendMessage(chatId, 
        '🎵 Вы уже использовали все свои вопросы о музыке (3 из 3).\n\n' +
        'Для получения дополнительной консультации обратитесь к нашему оператору:\n' +
        '📞 +7 (4212) 31-63-68\n\n' +
        'Или воспользуйтесь поиском концертов в нашем каталоге!',
        { parse_mode: 'Markdown' });
      return;
    }

    // Активируем режим диалога
    userContext.musicQuestions.isActive = true;
    this.userContexts.set(chatId, userContext);

    const message = `🎵 **Музыкальный консультант**\n\n` +
      `💡 Задайте вопрос о классической музыке, композиторах, исполнителях или музыкальных инструментах.\n\n` +
      `📝 **Примеры вопросов:**\n` +
      `• Что такое симфония?\n` +
      `• Кто написал "Времена года"?\n` +
      `• Чем отличается скрипка от альта?\n` +
      `• Что такое кроссовер в музыке?\n\n` +
      `📊 **Осталось вопросов: ${remaining} из ${count}**\n\n` +
      `✍️ Напишите свой вопрос:`;

    await this.bot.sendMessage(chatId, message, { parse_mode: 'Markdown' });
  }

  private async handleMusicQuestionAnswer(chatId: number, question: string) {
    const userContext = this.userContexts.get(chatId);
    if (!userContext?.musicQuestions?.isActive) {
      return;
    }

    const { count, used } = userContext.musicQuestions;
    const remaining = count - used;

    if (remaining <= 0) {
      // Деактивируем режим
      userContext.musicQuestions.isActive = false;
      this.userContexts.set(chatId, userContext);
      
      await this.bot.sendMessage(chatId, 
        '🎵 Вы уже использовали все свои вопросы о музыке.\n\n' +
        'Для получения дополнительной консультации обратитесь к нашему оператору.');
      return;
    }

    // Проверяем на команды выхода
    const exitCommands = ['выход', 'стоп', 'отмена', 'назад', 'главное меню', '↺ главное меню'];
    if (exitCommands.includes(question.toLowerCase())) {
      userContext.musicQuestions.isActive = false;
      this.userContexts.set(chatId, userContext);
      
      await this.bot.sendMessage(chatId, 
        '🎵 Диалог с музыкальным консультантом завершен.\n\n' +
        'Возвращайтесь к обычному поиску концертов или используйте кнопки меню.');
      return;
    }

    try {
      // Отправляем индикатор печати
      await this.bot.sendChatAction(chatId, 'typing');
      
      // Получаем ответ от OpenRouter
      const answer = await openRouterService.askMusicQuestion(question);
      
      // Записываем статистику музыкального вопроса
      await this.recordUserActivity(
        { chat: { id: chatId }, from: { id: chatId, username: '', first_name: '' } } as TelegramBot.Message,
        'music_question',
        question,
        'music',
        'music_answer'
      );
      
      // Увеличиваем счетчик использованных вопросов
      userContext.musicQuestions.used += 1;
      const newRemaining = count - userContext.musicQuestions.used;
      
      // Отправляем ответ
      let response = `🎵 **Ответ консультанта:**\n\n${answer}\n\n`;
      
      if (newRemaining > 0) {
        response += `📊 **Осталось вопросов: ${newRemaining} из ${count}**\n\n`;
        response += `✍️ Можете задать еще один вопрос или напишите "выход" для завершения диалога.\n\n` +
          `🏠 Либо нажмите кнопку "↺ Главное меню" для возврата к основным функциям.`;
      } else {
        response += `🎯 **Это был ваш последний вопрос (${count} из ${count}).**\n\n`;
        response += `Спасибо за использование музыкального консультанта!\n\n`;
        response += `📞 Для дополнительных консультаций: +7 (4212) 31-63-68\n\n`;
        response += `🏠 Нажмите кнопку "↺ Главное меню" для возврата к основным функциям.`;
        
        // Деактивируем режим
        userContext.musicQuestions.isActive = false;
      }
      
      this.userContexts.set(chatId, userContext);
      await this.bot.sendMessage(chatId, response, { parse_mode: 'Markdown' });
      
    } catch (error) {
      console.error('Error processing music question:', error);
      await this.bot.sendMessage(chatId, 
        '🎵 Произошла ошибка при обработке вашего вопроса. Попробуйте еще раз или обратитесь к оператору.');
    }
  }

  private async recordUserActivity(msg: TelegramBot.Message, messageType: string, content: string, queryType?: string, actionType?: string, eventsFound?: number) {
    try {
      const user = msg.from;
      if (!user) return;

      await statsService.recordBotUsage({
        userId: user.id.toString(),
        chatId: msg.chat.id.toString(),
        username: user.username || null,
        firstName: user.first_name || null,
        lastName: user.last_name || null,
        messageType,
        messageContent: content,
        queryType: queryType || null,
        actionType: actionType || null,
        eventsFound: eventsFound || 0,
      });
    } catch (error) {
      console.error('Error recording user activity:', error);
    }
  }
}

export const telegramBot = new PhilharmonicTelegramBot();