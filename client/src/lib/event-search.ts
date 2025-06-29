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
  const responses = {
    noResults: [
      `Извините, по вашему запросу "${query}" мероприятий не найдено.`,
      "Возможно, вас заинтересуют наши ближайшие мероприятия или вы можете подписаться на обновления афиши.",
      "Также вы можете связаться с нашей кассой для получения дополнительной информации."
    ].join(" "),
    
    singleResult: (event: any) => [
      `Найдено мероприятие: "${event.title}" - ${event.artist}.`,
      `Дата: ${event.date}, ${event.time} в ${event.venue}.`,
      `${event.description}`,
      `Цены: ${event.priceRange}.`,
      `Возрастное ограничение: ${event.ageRestriction}.`,
      "Билеты можно приобрести на нашем официальном сайте."
    ].join(" "),
    
    multipleResults: (count: number) => [
      `Найдено ${count} мероприятий по вашему запросу.`,
      "Можете уточнить, что вас интересует больше: конкретная дата, исполнитель или ценовая категория?"
    ].join(" ")
  };

  if (results.length === 0) {
    return responses.noResults;
  } else if (results.length === 1) {
    return responses.singleResult(results[0]);
  } else {
    return responses.multipleResults(results.length);
  }
}
