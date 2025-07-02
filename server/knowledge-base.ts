// База знаний для ответов на частые вопросы посетителей филармонии
export interface ContactInfo {
  name: string;
  phone: string;
  department: string;
  workingHours?: string;
}

export interface VenueInfo {
  name: string;
  address: string;
  capacity?: number;
  description: string;
}

export const CONTACT_INFO: ContactInfo[] = [
  {
    name: "Касса концертного зала",
    phone: "+7 (4212) 31-63-68",
    department: "Продажа билетов",
    workingHours: "Ежедневно с 11:00 до 19:00"
  },
  {
    name: "Заведующая концертным залом",
    phone: "+7 (4212) 32-59-19",
    department: "Администрация зала"
  },
  {
    name: "Служба отдела продаж",
    phone: "+7 (4212) 32-89-51",
    department: "Продажи и бронирование"
  },

  {
    name: "Кадровая служба",
    phone: "+7 (4212) 32-85-74",
    department: "Вопросы трудоустройства"
  }
];

export const VENUE_INFO: VenueInfo[] = [
  {
    name: "Большой зал",
    address: "ул. Шевченко, 7",
    capacity: 462,
    description: "Основной концертный зал с партером и балконом (8 рядов)"
  },
  {
    name: "Малый зал",
    address: "ул. Шевченко, 7",
    description: "Камерный зал для небольших концертов и мероприятий"
  },
  {
    name: "Администрация",
    address: "ул. Муравьёва-Амурского, 8 (2-й этаж)",
    description: "Административные офисы филармонии"
  }
];

export const TICKET_SALES_POINTS = [
  {
    name: "Касса концертного зала",
    address: "ул. Шевченко, 7",
    workingHours: "Ежедневно с 11:00 до 19:00",
    paymentMethods: "Наличные, банковские карты (Visa, MasterCard, МИР)"
  },
  {
    name: "ТЦ НК-СИТИ",
    address: "ул. Карла Маркса, 76"
  },
  {
    name: "Кинотеатр Совкино",
    address: "ул. Муравьёва-Амурского, 34"
  },
  {
    name: "ТЦ Горизонт",
    address: "ул. Большая, 88"
  }
];

export const FAQ_RESPONSES = {
  // Билеты и цены
  "билеты": `🎫 **Покупка билетов:**

**Касса филармонии:**
• Адрес: ул. Шевченко, 7
• Время: ежедневно с 11:00 до 19:00
• Телефон: +7 (4212) 31-63-68

**Дополнительные точки продаж:**
• ТЦ "НК-СИТИ" (ул. Карла Маркса, 76)
• Кинотеатр "Совкино" (ул. Муравьёва-Амурского, 34)
• ТЦ "Горизонт" (ул. Большая, 88)

**Онлайн:** На официальном сайте phildv.ru

**Способы оплаты:** Наличные, банковские карты`,

  // Адрес и проезд
  "адрес": `📍 **Адреса филармонии:**

**Концертные залы:**
• ул. Шевченко, 7 (центр города)
• Большой зал - 462 места
• Малый зал - камерные концерты

**Администрация:**
• ул. Муравьёва-Амурского, 8 (2-й этаж)

**Навигация:**
🗺️ Яндекс Карты: https://yandex.ru/maps/?text=Хабаровск%20Шевченко%207
🗺️ 2ГИС: https://2gis.ru/khabarovsk/search/Хабаровская%20краевая%20филармония%20концертный%20зал

**Как добраться:** Центр Хабаровска, удобно на общественном транспорте`,

  // Контакты
  "контакты": `📞 **Контакты:**

**Касса:** +7 (4212) 31-63-68
**Администрация зала:** +7 (4212) 32-59-19
**Отдел продаж:** +7 (4212) 32-89-51

**Email:** habfil@mail.ru
**Сайт:** phildv.ru

Для связи с оператором нажмите кнопку "👨‍💼 Оператор"`,

  // Режим работы
  "время": `🕐 **Режим работы:**

**Касса концертного зала:**
• Ежедневно с 11:00 до 19:00
• Адрес: ул. Шевченко, 7
• Телефон: +7 (4212) 31-63-68

**Концерты:** Обычно начинаются в 17:00 или 18:30

Актуальное расписание концертов смотрите на сайте или спросите у меня!`,

  // О филармонии
  "филармония": `🎼 **О Хабаровской краевой филармонии:**

**Творческие коллективы:**
• Дальневосточный академический симфонический оркестр "ДВАСО"
• Оркестр русских народных инструментов "Русский оркестр"
• Ансамбль камерной музыки "Глория"
• Государственный концертный ансамбль "Дальний Восток"

**Залы:** Большой зал (462 места), Малый зал
**Сайт:** phildv.ru`,

  // Оператор/справка
  "оператор": {
    keywords: ["оператор", "живой человек", "справка", "менеджер", "консультант"],
    response: `👨‍💼 **Связь с оператором:**

Для получения консультации обратитесь:

**Касса:** [+7 (4212) 31-63-68](tel:+74212316368) (11:00-19:00)
**Отдел продаж:** [+7 (4212) 32-89-51](tel:+74212328951)
**Email:** habfil@mail.ru

Или посетите кассу по адресу ул. Шевченко, 7

Я могу помочь найти концерты, узнать цены и получить основную информацию!`
  },

  // Приветствия
  "приветствия": {
    утром: [
      "Доброе утро! 🌅 Добро пожаловать в Хабаровскую краевую филармонию! Помогу найти концерты и ответить на вопросы.",
      "Доброе утро! ☀️ Рад видеть вас! Что вас интересует в мире классической музыки?",
      "Утро доброе! 🎼 Чем могу помочь? Ищете концерт или нужна информация о филармонии?"
    ],
    днем: [
      "Добрый день! 🎵 Добро пожаловать в Хабаровскую краевую филармонию! Помогу с поиском концертов.",
      "Здравствуйте! 🎭 Рад помочь с выбором культурных мероприятий. Что вас интересует?",
      "Добрый день! 🎪 Чем могу быть полезен? Расскажу о концертах или отвечу на вопросы."
    ],
    вечером: [
      "Добрый вечер! 🌆 Добро пожаловать! Может, подберем концерт на выходные?",
      "Вечер добрый! 🎼 Помогу найти интересное мероприятие. Что предпочитаете?",
      "Добрый вечер! 🎹 Рад видеть! Ищете что-то особенное в мире музыки?"
    ],
    общие: [
      "Привет! 👋 Добро пожаловать в Хабаровскую краевую филармонию! Помогу найти концерты.",
      "Здравствуйте! 🎵 Рад помочь с культурными мероприятиями. Что вас интересует?",
      "Привет! 🎭 Чем могу помочь? Концерты, билеты, расписание?"
    ]
  },

  // Вежливые ответы
  "вежливость": {
    благодарность: [
      "Пожалуйста! 😊 Всегда рад помочь. Если будут еще вопросы - обращайтесь!",
      "Не за что! 🎵 Рад был полезен. Хорошего дня!",
      "На здоровье! Приходите на концерты! 🎼"
    ],
    прощание: [
      "До свидания! 👋 Ждем вас на концертах!",
      "Хорошего дня! 🌟 Заходите еще!",
      "До встречи! 🎵 Приятно было помочь!"
    ],
    извинения: [
      "Извините, не совсем понял ваш вопрос. Можете переформулировать?",
      "Простите, попробуйте задать вопрос по-другому. Или используйте кнопки меню.",
      "Извините за путаницу. Давайте я помогу найти нужную информацию!"
    ]
  }
};

// Функция получения случайного элемента из массива
function getRandomItem<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

// Функция определения времени суток
function getTimeOfDay(): 'утром' | 'днем' | 'вечером' {
  const hour = new Date().getHours();
  if (hour >= 6 && hour < 12) return 'утром';
  if (hour >= 12 && hour < 18) return 'днем';
  return 'вечером';
}

// Функция проверки на приветствие
export function checkForGreeting(query: string): string | null {
  const queryLower = query.toLowerCase().trim();
  
  const greetings = [
    'привет', 'здравствуй', 'здравствуйте', 'добрый день', 'доброе утро', 'добрый вечер',
    'добро пожаловать', 'салют', 'хай', 'hi', 'hello'
  ];
  
  const isGreeting = greetings.some(greeting => queryLower.includes(greeting));
  
  if (isGreeting) {
    const timeOfDay = getTimeOfDay();
    const responses = FAQ_RESPONSES.приветствия as any;
    
    if (queryLower.includes('утро')) {
      return getRandomItem(responses.утром);
    } else if (queryLower.includes('день')) {
      return getRandomItem(responses.днем);
    } else if (queryLower.includes('вечер')) {
      return getRandomItem(responses.вечером);
    } else {
      // Приветствие без времени - выбираем по текущему времени
      return getRandomItem(responses[timeOfDay]);
    }
  }
  
  return null;
}

// Функция проверки на благодарность
export function checkForThanks(query: string): string | null {
  const queryLower = query.toLowerCase().trim();
  
  const thanksWords = [
    'спасибо', 'благодарю', 'благодарность', 'спс', 'thanks', 'thank you'
  ];
  
  const isThanks = thanksWords.some(word => queryLower.includes(word));
  
  if (isThanks) {
    const responses = FAQ_RESPONSES.вежливость as any;
    return getRandomItem(responses.благодарность);
  }
  
  return null;
}

// Функция проверки на прощание
export function checkForGoodbye(query: string): string | null {
  const queryLower = query.toLowerCase().trim();
  
  const goodbyeWords = [
    'пока', 'до свидания', 'прощай', 'увидимся', 'до встречи', 'bye', 'goodbye'
  ];
  
  const isGoodbye = goodbyeWords.some(word => queryLower.includes(word));
  
  if (isGoodbye) {
    const responses = FAQ_RESPONSES.вежливость as any;
    return getRandomItem(responses.прощание);
  }
  
  return null;
}

// Функция поиска подходящего ответа
export function findBestResponse(query: string): string | null {
  const queryLower = query.toLowerCase();
  
  // Сначала проверяем вежливые фразы
  const greetingResponse = checkForGreeting(query);
  if (greetingResponse) return greetingResponse;
  
  const thanksResponse = checkForThanks(query);
  if (thanksResponse) return thanksResponse;
  
  const goodbyeResponse = checkForGoodbye(query);
  if (goodbyeResponse) return goodbyeResponse;
  
  // Проверяем билеты
  if (queryLower.includes('билет') || queryLower.includes('купить') || queryLower.includes('цена')) {
    return FAQ_RESPONSES.билеты;
  }
  
  // Проверяем адрес
  if (queryLower.includes('адрес') || queryLower.includes('где находится') || queryLower.includes('проезд')) {
    return FAQ_RESPONSES.адрес;
  }
  
  // Проверяем контакты
  if (queryLower.includes('контакт') || queryLower.includes('телефон') || queryLower.includes('связь')) {
    return FAQ_RESPONSES.контакты;
  }
  
  // Проверяем время работы
  if (queryLower.includes('время') || queryLower.includes('режим') || queryLower.includes('часы')) {
    return FAQ_RESPONSES.время;
  }
  
  // Проверяем о филармонии
  if (queryLower.includes('филармон') || queryLower.includes('оркестр') || queryLower.includes('история')) {
    return FAQ_RESPONSES.филармония;
  }
  
  return null;
}

// Функция для определения, нужна ли помощь оператора
export function needsOperatorHelp(query: string): boolean {
  const operatorKeywords = [
    "оператор", "живой человек", "справка", "менеджер", "консультант",
    "жалоба", "претензия", "проблема с билетом", "возврат", "отмена"
  ];
  
  const queryLower = query.toLowerCase();
  return operatorKeywords.some(keyword => queryLower.includes(keyword));
}

// Функция генерации ответа с контактами
export function generateContactResponse(department?: string): string {
  if (department === "касса") {
    return FAQ_RESPONSES["билеты"];
  }
  
  if (department === "справка" || department === "оператор") {
    return `👤 **Связь с оператором:**

**Касса:** [+7 (4212) 31-63-68](tel:+74212316368) (11:00-19:00)
**Отдел продаж:** [+7 (4212) 32-89-51](tel:+74212328951)
**Email:** habfil@mail.ru

Или посетите кассу по адресу ул. Шевченко, 7

Я могу помочь найти концерты, узнать цены и получить основную информацию!`;
  }
  
  return FAQ_RESPONSES["контакты"];
}