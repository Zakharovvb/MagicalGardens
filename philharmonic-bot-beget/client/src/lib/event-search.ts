export interface SearchFilters {
  genre?: string;
  venue?: string;
  priceMax?: number;
  date?: string;
  timeOfDay?: 'day' | 'evening' | 'morning';
  audienceType?: 'kids' | 'family' | 'adult';
  priceRange?: string;
  hall?: string;
}

// Функция для получения текущих дат
function getCurrentDates() {
  const now = new Date();
  const today = new Date(now);
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  
  // Выходные (суббота и воскресенье текущей недели)
  const currentDay = now.getDay(); // 0 = воскресенье, 6 = суббота
  const saturday = new Date(now);
  const sunday = new Date(now);
  
  // Получаем ближайшие субботу и воскресенье
  if (currentDay === 0) { // воскресенье
    saturday.setDate(saturday.getDate() + 6);
    sunday.setDate(sunday.getDate() + 7);
  } else if (currentDay === 6) { // суббота
    saturday.setDate(saturday.getDate());
    sunday.setDate(sunday.getDate() + 1);
  } else { // понедельник-пятница
    saturday.setDate(saturday.getDate() + (6 - currentDay));
    sunday.setDate(sunday.getDate() + (7 - currentDay));
  }
  
  return {
    today: formatDateForComparison(today),
    tomorrow: formatDateForComparison(tomorrow),
    saturday: formatDateForComparison(saturday),
    sunday: formatDateForComparison(sunday)
  };
}

// Функция для форматирования даты для сравнения
function formatDateForComparison(date: Date): string {
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${day}.${month}`;
}

// Функция для парсинга естественных временных запросов
function parseDateQuery(query: string): string[] {
  const normalizedQuery = query.toLowerCase();
  const dates = getCurrentDates();
  const matchedDates: string[] = [];
  
  // Сегодня
  if (normalizedQuery.includes('сегодня')) {
    matchedDates.push(dates.today);
  }
  
  // Завтра
  if (normalizedQuery.includes('завтра')) {
    matchedDates.push(dates.tomorrow);
  }
  
  // Выходные
  if (normalizedQuery.includes('выходные') || normalizedQuery.includes('выходных')) {
    matchedDates.push(dates.saturday, dates.sunday);
  }
  
  // Суббота
  if (normalizedQuery.includes('субботу') || normalizedQuery.includes('суббота')) {
    matchedDates.push(dates.saturday);
  }
  
  // Воскресенье
  if (normalizedQuery.includes('воскресенье') || normalizedQuery.includes('воскресенья')) {
    matchedDates.push(dates.sunday);
  }
  
  return matchedDates;
}

export function parseSearchQuery(query: string): {
  keywords: string[];
  filters: SearchFilters;
} {
  const normalizedQuery = query.toLowerCase();
  const keywords: string[] = [];
  const filters: SearchFilters = {};

  // Extract genre keywords
  const genreMap = {
    'джаз': 'джаз',
    'классика': 'классика',
    'классический': 'классика',
    'фолк': 'фолк',
    'народный': 'фолк',
    'детский': 'детские',
    'детские': 'детские',
    'семейный': 'детские',
    'симфон': 'классика',
    'камерный': 'камерная музыка',
    'хор': 'хоровая музыка'
  };

  // Extract venue keywords
  const venueMap = {
    'большой зал': 'Большой зал',
    'камерный зал': 'Камерный зал',
    'малый зал': 'Малый зал',
  };

  // Parse time of day
  if (normalizedQuery.includes('утром') || normalizedQuery.includes('утренний') || normalizedQuery.includes('утренние')) {
    filters.timeOfDay = 'morning';
  } else if (normalizedQuery.includes('днем') || normalizedQuery.includes('дневной') || normalizedQuery.includes('дневные')) {
    filters.timeOfDay = 'day';
  } else if (normalizedQuery.includes('вечером') || normalizedQuery.includes('вечерний') || normalizedQuery.includes('вечерние')) {
    filters.timeOfDay = 'evening';
  }

  // Parse audience type
  if (normalizedQuery.includes('детям') || normalizedQuery.includes('детский') || normalizedQuery.includes('детские')) {
    filters.audienceType = 'kids';
    filters.genre = 'детские'; // автоматически добавляем жанр
  }
  
  if (normalizedQuery.includes('семейный') || normalizedQuery.includes('семьей')) {
    filters.audienceType = 'family';
  }

  // Parse date keywords
  const dateMatches = parseDateQuery(normalizedQuery);
  if (dateMatches.length > 0) {
    filters.date = dateMatches.join('|'); // Для поиска по нескольким датам
  }

  // Extract price keywords
  const priceMatch = normalizedQuery.match(/до\s*(\d+)/);
  if (priceMatch) {
    filters.priceMax = parseInt(priceMatch[1]);
  }

  // Parse hall/venue keywords
  if (normalizedQuery.includes('большой зал') || normalizedQuery.includes('большом зале')) {
    filters.hall = 'Большой зал';
  } else if (normalizedQuery.includes('малый зал') || normalizedQuery.includes('малом зале') || 
             normalizedQuery.includes('камерный зал') || normalizedQuery.includes('камерном зале')) {
    filters.hall = 'Малый зал';
  }

  // Check for genre matches
  Object.entries(genreMap).forEach(([key, value]) => {
    if (normalizedQuery.includes(key)) {
      filters.genre = value;
    }
  });

  // Check for venue matches
  Object.entries(venueMap).forEach(([key, value]) => {
    if (normalizedQuery.includes(key)) {
      filters.venue = value;
    }
  });

  // Extract remaining keywords (исключаем временные и возрастные маркеры)
  const excludeWords = [
    'сегодня', 'завтра', 'выходные', 'суббота', 'воскресенье',
    'днем', 'вечером', 'дневной', 'вечерний', 'утром', 'утренний', 'утренние', 'дневные', 'вечерние',
    'детям', 'детский', 'детские', 'семейный', 'семьей',
    'концерт', 'билет', 'билеты', 'мероприятие', 'программа',
    'большой', 'малый', 'камерный', 'зал', 'зале', 'большом', 'малом', 'камерном',
    'до', 'рублей', 'руб'
  ];
  
  const words = normalizedQuery.split(/\s+/);
  words.forEach(word => {
    if (word.length > 2 && 
        !Object.keys(genreMap).includes(word) &&
        !Object.keys(venueMap).some(v => v.includes(word)) &&
        !excludeWords.includes(word) &&
        !word.match(/\d+/)) {
      keywords.push(word);
    }
  });

  return { keywords, filters };
}

export function generateBotResponse(query: string, results: any[]): string {
  if (results.length === 0) {
    // Проверяем FAQ перед выдачей ответа "не найдено"
    const faqResponse = checkForFAQKeywords(query);
    if (faqResponse) {
      return faqResponse;
    }
    
    return `К сожалению, не нашел мероприятий по запросу "${query}". 

Попробуйте:
• Изменить поисковый запрос
• Спросить про "контакты", "билеты" или "адрес"
• Написать "оператор" для связи с консультантом`;
  }

  const responseIntros = [
    `Нашел ${results.length} интересных мероприятий по вашему запросу:`,
    `По запросу "${query}" найдено ${results.length} концертов:`,
    `Вот что удалось найти (${results.length} мероприятий):`,
  ];

  return responseIntros[Math.floor(Math.random() * responseIntros.length)];
}

export function checkForFAQKeywords(query: string): string | null {
  const queryLower = query.toLowerCase();
  
  // Билеты и покупка
  if (queryLower.includes("билет") || queryLower.includes("купить") || queryLower.includes("цена") || queryLower.includes("стоимость")) {
    return `🎫 **Покупка билетов:**

**Касса филармонии:**
• Адрес: ул. Шевченко, 7
• Время: ежедневно с 11:00 до 19:00
• Телефон: +7 (4212) 31-63-68

**Дополнительные точки продаж:**
• ТЦ "НК-СИТИ" (ул. Карла Маркса, 76)
• Кинотеатр "Совкино" (ул. Муравьёва-Амурского, 34)
• ТЦ "Горизонт" (ул. Большая, 88)

**Онлайн:** На официальном сайте phildv.ru`;
  }
  
  // Адрес и местоположение
  if (queryLower.includes("адрес") || queryLower.includes("где находится") || queryLower.includes("как добраться")) {
    return `📍 **Адреса филармонии:**

**Концертные залы:**
• ул. Шевченко, 7 (центр города)
• Большой зал - 462 места
• Малый зал - камерные концерты

**Администрация:**
• ул. Муравьёва-Амурского, 8 (2-й этаж)`;
  }
  
  // Контакты
  if (queryLower.includes("контакт") || queryLower.includes("телефон") || queryLower.includes("связь")) {
    return `📞 **Контакты:**

**Касса:** +7 (4212) 31-63-68
**Администрация зала:** +7 (4212) 32-59-19
**Отдел продаж:** +7 (4212) 32-89-51
**Приемная:** +7 (4212) 32-93-11

**Email:** habfil@mail.ru
**Сайт:** phildv.ru

Хотите связаться с оператором? Скажите "оператор"`;
  }
  
  // Время работы
  if (queryLower.includes("время") || queryLower.includes("режим работы") || queryLower.includes("когда работает")) {
    return `🕐 **Режим работы:**

**Касса концертного зала:**
• Ежедневно с 11:00 до 19:00
• Адрес: ул. Шевченко, 7
• Телефон: +7 (4212) 31-63-68

**Концерты:** Обычно начинаются в 17:00 или 18:30`;
  }
  
  // Оператор
  if (queryLower.includes("оператор") || queryLower.includes("живой человек") || queryLower.includes("справка")) {
    return `👨‍💼 **Связь с оператором:**

**Приемная:** +7 (4212) 32-93-11
**Касса:** +7 (4212) 31-63-68 (11:00-19:00)
**Email:** habfil@mail.ru

Или посетите кассу по адресу ул. Шевченко, 7`;
  }
  
  // О филармонии
  if (queryLower.includes("филармония") || queryLower.includes("о вас") || queryLower.includes("коллектив") || queryLower.includes("оркестр")) {
    return `🎼 **О Хабаровской краевой филармонии:**

**Творческие коллективы:**
• Дальневосточный академический симфонический оркестр "ДВАСО"
• Оркестр русских народных инструментов "Русский оркестр"
• Ансамбль камерной музыки "Глория"
• Государственный концертный ансамбль "Дальний Восток"

**Залы:** Большой зал (462 места), Малый зал
**Сайт:** phildv.ru`;
  }
  
  return null;
}
