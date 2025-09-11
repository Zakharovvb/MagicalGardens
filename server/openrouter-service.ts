import fetch from 'node-fetch';

interface OpenRouterResponse {
  id: string;
  object: string;
  created: number;
  model: string;
  choices: {
    index: number;
    message: {
      role: string;
      content: string;
    };
    finish_reason: string;
  }[];
  usage: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

export class OpenRouterService {
  private apiKey: string;
  private baseUrl = 'https://openrouter.ai/api/v1';
  
  constructor() {
    this.apiKey = process.env.OPENROUTER_API_KEY || '';
    if (!this.apiKey) {
      console.log('⚠️ OpenRouter API key not found. Music consultation feature will be disabled.');
    }
  }

  async askMusicQuestion(question: string): Promise<string> {
    if (!this.apiKey) {
      return 'К сожалению, сервис музыкальных консультаций временно недоступен. Обратитесь к администратору.';
    }

    try {
      const systemPrompt = `Ты - эксперт по классической музыке и академическому музыкальному искусству. Ты консультируешь посетителей филармонии в России.

Твоя задача:
- Отвечать только на вопросы о музыке, композиторах, исполнителях, музыкальных жанрах
- Давать образовательные и познавательные ответы
- Использовать простой, понятный язык
- Упоминать российских и зарубежных композиторов и исполнителей
- Рассказывать о музыкальных инструментах, жанрах, стилях
- Отвечать на русском языке

Не отвечай на вопросы:
- Не связанные с музыкой
- О политике, религии
- О личной жизни композиторов (только творчество)
- Технические вопросы о боте

Если вопрос не о музыке, вежливо перенаправь к музыкальной теме.

Ответ должен быть не более 200 слов, информативным и интересным.`;

      const response = await fetch(`${this.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': 'https://philharmonic-bot.replit.app',
          'X-Title': 'Philharmonic Bot'
        },
        body: JSON.stringify({
          model: 'google/gemma-7b-it:free', // БЕСПЛАТНАЯ модель Google Gemma
          messages: [
            {
              role: 'system',
              content: systemPrompt
            },
            {
              role: 'user',
              content: question
            }
          ],
          max_tokens: 500,
          temperature: 0.7
        })
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('OpenRouter API error:', response.status, errorText);
        return 'Извините, произошла ошибка при обращении к музыкальному консультанту. Попробуйте позже.';
      }

      const data = await response.json() as OpenRouterResponse;
      
      if (!data.choices || data.choices.length === 0) {
        console.error('No choices in OpenRouter response:', data);
        return 'Извините, не удалось получить ответ от музыкального консультанта.';
      }

      const answer = data.choices[0].message.content.trim();
      
      // Логируем использование для мониторинга (бесплатная модель!)
      console.log(`OpenRouter usage: ${data.usage?.total_tokens || 0} tokens, model: ${data.model} (FREE)`);
      
      return answer;

    } catch (error) {
      console.error('OpenRouter service error:', error);
      return 'Извините, произошла ошибка при обращении к музыкальному консультанту. Попробуйте позже.';
    }
  }

  isAvailable(): boolean {
    return !!this.apiKey;
  }
}

export const openRouterService = new OpenRouterService();