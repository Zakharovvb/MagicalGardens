export interface SearchFilters {
  genre?: string;
  venue?: string;
  priceMax?: number;
  date?: string;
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
  };

  // Extract venue keywords
  const venueMap = {
    'большой зал': 'Большой зал',
    'камерный зал': 'Камерный зал',
    'малый зал': 'Малый зал',
  };

  // Extract date keywords
  const dateKeywords = [
    'выходные', 'суббота', 'воскресенье', 'завтра', 'сегодня',
    'следующая неделя', 'на неделе', 'в январе', 'в феврале'
  ];

  // Extract price keywords
  const priceMatch = normalizedQuery.match(/до\s*(\d+)/);
  if (priceMatch) {
    filters.priceMax = parseInt(priceMatch[1]);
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

  // Extract remaining keywords
  const words = normalizedQuery.split(/\s+/);
  words.forEach(word => {
    if (word.length > 2 && 
        !Object.keys(genreMap).includes(word) &&
        !Object.keys(venueMap).some(v => v.includes(word)) &&
        !dateKeywords.some(d => d.includes(word)) &&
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
