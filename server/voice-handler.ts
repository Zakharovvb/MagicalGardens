import { pipeline } from '@xenova/transformers';
import fs from 'fs';
import path from 'path';
import { promisify } from 'util';
import ffmpeg from 'fluent-ffmpeg';
import { decode } from 'wav-decoder';
import OpenAI from 'openai';
import { TextToSpeechClient } from '@google-cloud/text-to-speech';
import fetch from 'node-fetch';

// Простой лимитер параллелизма для Whisper операций
class SimpleLimit {
  private running = 0;
  private queue: Array<() => void> = [];
  
  constructor(private limit: number) {}
  
  async run<T>(fn: () => Promise<T>): Promise<T> {
    if (this.running < this.limit) {
      this.running++;
      try {
        return await fn();
      } finally {
        this.running--;
        this.processQueue();
      }
    }
    
    return new Promise<T>((resolve, reject) => {
      this.queue.push(async () => {
        this.running++;
        try {
          resolve(await fn());
        } catch (error) {
          reject(error);
        } finally {
          this.running--;
          this.processQueue();
        }
      });
    });
  }
  
  private processQueue() {
    if (this.queue.length > 0 && this.running < this.limit) {
      const next = this.queue.shift()!;
      next();
    }
  }
}

// Глобальный лимитер для Whisper (максимум 1 одновременная операция)
const whisperLimit = new SimpleLimit(1);

// Простое объявление типов для wav-decoder
declare module 'wav-decoder' {
  export function decode(buffer: Buffer): Promise<{
    sampleRate: number;
    numberOfChannels: number;
    length: number;
    channelData: Float32Array[];
  }>;
}

const writeFile = promisify(fs.writeFile);
const unlink = promisify(fs.unlink);

export class VoiceHandler {
  private whisperPipeline: any = null;
  private initPromise: Promise<void> | null = null; // Для безопасной конкурентной инициализации
  private openai?: OpenAI;
  private googleTTS?: TextToSpeechClient;
  
  // Статистика производительности для мониторинга
  private stats = {
    transcriptions: 0,
    timeouts: 0,
    errors: 0,
    totalProcessingTime: 0,
    averageProcessingTime: 0
  };
  
  // Константы для таймаутов и ограничений (оптимизированные для стабильности)
  private readonly AUDIO_TIMEOUT = 20000; // 20 секунд для аудио операций
  private readonly TRANSCRIPTION_TIMEOUT = 45000; // 45 секунд для распознавания
  private readonly MAX_AUDIO_SIZE = 20 * 1024 * 1024; // 20MB максимальный размер аудио
  private readonly MAX_AUDIO_DURATION = 300; // 5 минут максимальная длительность

  constructor() {
    // Создаем OpenAI клиент только если ключ доступен
    if (process.env.OPENAI_API_KEY) {
      this.openai = new OpenAI({
        apiKey: process.env.OPENAI_API_KEY,
      });
    }
    
    // Создаем Google TTS клиент - он работает с переменными окружения или ADC
    try {
      this.googleTTS = new TextToSpeechClient();
      console.log('Google TTS client initialized successfully');
    } catch (error) {
      console.log('Google TTS client initialization failed:', (error as Error).message);
    }
  }

  async initializeWhisper() {
    // Если уже инициализировано, возвращаем
    if (this.whisperPipeline) {
      return;
    }

    // Если уже идет инициализация, ждем ее завершения
    if (this.initPromise) {
      await this.initPromise;
      return;
    }

    // Создаем промис инициализации
    this.initPromise = this.performWhisperInitialization();
    
    try {
      await this.initPromise;
    } finally {
      this.initPromise = null; // Очищаем промис после завершения
    }
  }

  private async performWhisperInitialization(): Promise<void> {
    try {
      console.log('Initializing Whisper model...');
      // Используем модель small для лучшего распознавания русского языка
      this.whisperPipeline = await pipeline(
        'automatic-speech-recognition',
        'Xenova/whisper-small'
      );
      console.log('Whisper model initialized successfully');
    } catch (error) {
      console.error('Failed to initialize Whisper:', error);
      this.whisperPipeline = null; // Обнуляем при ошибке
      throw error;
    }
  }

  async transcribeAudio(audioBuffer: Buffer): Promise<string> {
    // Применяем лимитер параллелизма для предотвращения перегрузки
    return whisperLimit.run(async () => {
      const startTime = Date.now();
      
      try {
        // Валидация входных данных
        this.validateAudioBuffer(audioBuffer);
        
        if (!this.whisperPipeline) {
          await this.initializeWhisper();
        }
        
        const result = await this.processAudioInternal(audioBuffer);
        
        // Обновляем статистику успешной операции
        const processingTime = Date.now() - startTime;
        this.updatePerformanceStats(processingTime, 'success');
        
        return result;
      } catch (error) {
        // Обновляем статистику ошибки
        const processingTime = Date.now() - startTime;
        const errorType = (error as Error).message.includes('Таймаут') ? 'timeout' : 'error';
        this.updatePerformanceStats(processingTime, errorType);
        throw error;
      }
    });
  }
  
  private async processAudioInternal(audioBuffer: Buffer): Promise<string> {

    // Создаем временные файлы с уникальными именами
    const timestamp = Date.now();
    const randomId = Math.random().toString(36).substring(7);
    const tempOgaFile = path.join('/tmp', `audio_${timestamp}_${randomId}.oga`);
    const tempWavFile = path.join('/tmp', `audio_${timestamp}_${randomId}.wav`);
    
    // Список всех временных файлов для гарантированной очистки
    const tempFiles = [tempOgaFile, tempWavFile];

    try {
      // Сохраняем исходный файл с таймаутом
      await this.withTimeout(
        writeFile(tempOgaFile, audioBuffer),
        this.AUDIO_TIMEOUT,
        'Таймаут при сохранении аудио файла'
      );
      
      console.log(`Converting OGA to WAV... (size: ${audioBuffer.length} bytes)`);

      // Конвертируем OGA в WAV для Whisper с таймаутом
      await this.withTimeout(
        this.convertAudioToWav(tempOgaFile, tempWavFile),
        this.AUDIO_TIMEOUT,
        'Таймаут при конвертации аудио'
      );
      
      // Проверяем, что WAV файл создан
      if (!fs.existsSync(tempWavFile)) {
        throw new Error('WAV файл не был создан при конвертации');
      }
      
      // Читаем WAV файл и декодируем с таймаутом
      const wavBuffer = await this.withTimeout(
        fs.promises.readFile(tempWavFile),
        this.AUDIO_TIMEOUT,
        'Таймаут при чтении WAV файла'
      );
      
      console.log('Decoding WAV file...');
      
      const audioData = await this.withTimeout(
        decode(wavBuffer),
        this.AUDIO_TIMEOUT,
        'Таймаут при декодировании аудио'
      );
      
      console.log('Audio decoded:', { 
        sampleRate: audioData.sampleRate, 
        channels: audioData.numberOfChannels,
        length: audioData.length,
        duration: audioData.length / audioData.sampleRate
      });
      
      // Проверяем длительность аудио
      const duration = audioData.length / audioData.sampleRate;
      if (duration > this.MAX_AUDIO_DURATION) {
        throw new Error(`Аудио слишком длинное: ${duration.toFixed(1)}с (максимум ${this.MAX_AUDIO_DURATION}с)`);
      }
      
      // Преобразуем в Float32Array для Whisper
      const audioArray = new Float32Array(audioData.channelData[0]);
      console.log('Transcribing audio...');
      
      // Передаем Float32Array с принудительным указанием русского языка и таймаутом
      const result = await this.withTimeout(
        this.whisperPipeline(audioArray, {
          language: 'ru', // Короткий код языка
          task: 'transcribe',
          return_timestamps: false
        }),
        this.TRANSCRIPTION_TIMEOUT,
        'Таймаут при распознавании речи'
      );

      console.log('Transcription result:', result);
      
      // Валидация результата
      if (!result || typeof result.text !== 'string') {
        throw new Error('Некорректный результат распознавания речи');
      }
      
      // Очищаем текст от знаков препинания и лишних пробелов
      let cleanText = result.text.trim();
      
      if (!cleanText) {
        throw new Error('Не удалось распознать речь в аудио сообщении');
      }
      
      cleanText = cleanText
        .replace(/[.,!?;:()«»""''`~]/g, '') // Убираем знаки препинания
        .replace(/\s+/g, ' ') // Заменяем множественные пробелы на одинарные
        .trim(); // Убираем пробелы в начале и конце
      
      console.log('Cleaned transcription:', cleanText);
      return cleanText;

    } catch (error) {
      console.error('Error transcribing audio:', error);
      
      // Определяем тип ошибки для более точного сообщения
      if ((error as Error).message.includes('Таймаут')) {
        throw new Error('Превышено время ожидания при обработке голосового сообщения. Попробуйте записать более короткое сообщение.');
      } else if ((error as Error).message.includes('слишком длинное')) {
        throw error;
      } else if ((error as Error).message.includes('Не удалось распознать речь')) {
        throw error;
      } else {
        throw new Error('Произошла ошибка при распознавании голосового сообщения. Попробуйте записать сообщение заново.');
      }
    } finally {
      // Гарантированная очистка всех временных файлов
      await this.cleanupTempFiles(tempFiles);
    }
  }

  private convertAudioToWav(inputFile: string, outputFile: string): Promise<void> {
    return new Promise((resolve, reject) => {
      let isCompleted = false;
      let ffmpegCommand: any = null;
      
      // Добавляем таймаут с убийством ffmpeg процесса
      const timeoutId = setTimeout(() => {
        if (!isCompleted) {
          isCompleted = true;
          console.log('Killing ffmpeg process due to timeout');
          if (ffmpegCommand) {
            try {
              ffmpegCommand.kill('SIGKILL');
            } catch (killError) {
              console.warn('Failed to kill ffmpeg process:', killError);
            }
          }
          reject(new Error('Таймаут при конвертации аудио'));
        }
      }, this.AUDIO_TIMEOUT);
      
      ffmpegCommand = ffmpeg(inputFile)
        .toFormat('wav')
        .audioFrequency(16000) // Whisper работает лучше с 16kHz
        .audioChannels(1) // Моно
        .audioCodec('pcm_s16le') // Явно указываем кодек
        .on('end', () => {
          if (!isCompleted) {
            isCompleted = true;
            clearTimeout(timeoutId);
            console.log('Audio conversion completed');
            resolve();
          }
        })
        .on('error', (error) => {
          if (!isCompleted) {
            isCompleted = true;
            clearTimeout(timeoutId);
            console.error('Audio conversion error:', error);
            reject(new Error(`Ошибка конвертации аудио: ${error.message}`));
          }
        })
        .on('progress', (progress) => {
          // Логируем прогресс для диагностики
          if (progress.percent && !isCompleted) {
            console.log(`Audio conversion progress: ${progress.percent.toFixed(1)}%`);
          }
        })
        .save(outputFile);
    });
  }

  async generateSpeech(text: string): Promise<Buffer> {
    try {
      // Пробуем в порядке: ttsMP3 (бесплатно) → Google TTS → OpenAI
      try {
        return await this.generateSpeechWithTTSMP3(text);
      } catch (ttsmp3Error) {
        console.log('ttsMP3 failed, trying Google TTS:', (ttsmp3Error as Error).message);
        
        if (this.googleTTS) {
          return await this.generateSpeechWithGoogle(text);
        } else if (this.openai) {
          return await this.generateSpeechWithOpenAI(text);
        } else {
          throw new Error('No TTS service available');
        }
      }
    } catch (error) {
      console.error('Speech generation failed:', error);
      throw error;
    }
  }

  private async generateSpeechWithTTSMP3(text: string): Promise<Buffer> {
    try {
      console.log('Generating speech with ttsMP3 for text:', text.substring(0, 100) + '...');
      
      // Ограничиваем текст до 3000 символов (лимит ttsMP3)
      const limitedText = text.substring(0, 3000);
      
      // Формируем запрос к ttsMP3 API
      const response = await fetch('https://ttsmp3.com/makemp3.php', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          msg: limitedText,
          lang: 'Tatyana', // Женский русский голос
          source: 'ttsmp3'
        })
      });

      if (!response.ok) {
        throw new Error(`ttsMP3 API error: ${response.status}`);
      }

      const result = await response.json() as any;
      
      if (result.Error !== 0 || !result.success || !result.URL) {
        throw new Error(`ttsMP3 generation failed: ${JSON.stringify(result)}`);
      }

      // Скачиваем сгенерированный MP3 файл
      const audioResponse = await fetch(result.URL);
      if (!audioResponse.ok) {
        throw new Error(`Failed to download MP3: ${audioResponse.status}`);
      }

      const audioBuffer = Buffer.from(await audioResponse.arrayBuffer());
      console.log('ttsMP3 speech generated successfully, size:', audioBuffer.length);
      return audioBuffer;
      
    } catch (error) {
      console.error('ttsMP3 generation failed:', error);
      throw error;
    }
  }

  private async generateSpeechWithGoogle(text: string): Promise<Buffer> {
    try {
      console.log('Generating speech with Google TTS for text:', text.substring(0, 100) + '...');
      
      const request = {
        input: { text: text.substring(0, 5000) }, // Google TTS поддерживает больше символов
        voice: { 
          languageCode: 'ru-RU',
          name: 'ru-RU-Wavenet-A', // Высококачественный женский голос
          ssmlGender: 'FEMALE' as const
        },
        audioConfig: { 
          audioEncoding: 'OGG_OPUS' as const,
          speakingRate: 1.0,
          pitch: 0.0
        },
      };

      const [response] = await this.googleTTS!.synthesizeSpeech(request);
      
      if (!response.audioContent) {
        throw new Error('No audio content received from Google TTS');
      }

      const audioBuffer = Buffer.from(response.audioContent as Uint8Array);
      console.log('Google TTS speech generated successfully, size:', audioBuffer.length);
      return audioBuffer;
      
    } catch (error) {
      console.error('Google TTS generation failed:', error);
      throw error;
    }
  }

  private async generateSpeechWithOpenAI(text: string): Promise<Buffer> {
    try {
      console.log('Generating speech with OpenAI for text:', text.substring(0, 100) + '...');
      
      const mp3 = await this.openai!.audio.speech.create({
        model: "tts-1",
        voice: "nova", // Женский голос, хорошо подходит для русского языка
        input: text.substring(0, 4096), // OpenAI ограничивает до 4096 символов
        response_format: "mp3",
        speed: 1.0
      });

      const buffer = Buffer.from(await mp3.arrayBuffer());
      console.log('OpenAI speech generated successfully, size:', buffer.length);
      return buffer;
      
    } catch (error) {
      console.error('OpenAI speech generation failed:', error);
      throw error;
    }
  }

  // Вспомогательные методы для улучшенной обработки ошибок

  private validateAudioBuffer(audioBuffer: Buffer): void {
    if (!audioBuffer || audioBuffer.length === 0) {
      throw new Error('Пустой аудио файл');
    }
    
    if (audioBuffer.length > this.MAX_AUDIO_SIZE) {
      throw new Error(`Аудио файл слишком большой: ${(audioBuffer.length / (1024 * 1024)).toFixed(1)}MB (максимум ${this.MAX_AUDIO_SIZE / (1024 * 1024)}MB)`);
    }
    
    // Проверяем минимальный размер файла (должен быть больше заголовка)
    if (audioBuffer.length < 100) {
      throw new Error('Аудио файл слишком маленький или поврежден');
    }
    
    // Проверка магических байтов Ogg
    if (audioBuffer.length >= 4) {
      const header = audioBuffer.subarray(0, 4).toString('ascii');
      if (header !== 'OggS') {
        console.warn('Предупреждение: файл не содержит заголовка Ogg, но продолжаем обработку');
      }
    }
  }
  
  // Методы мониторинга производительности
  private updatePerformanceStats(processingTime: number, result: 'success' | 'error' | 'timeout') {
    this.stats.transcriptions++;
    this.stats.totalProcessingTime += processingTime;
    this.stats.averageProcessingTime = this.stats.totalProcessingTime / this.stats.transcriptions;
    
    if (result === 'error') this.stats.errors++;
    if (result === 'timeout') this.stats.timeouts++;
    
    // Логируем статистику каждые 5 операций для мониторинга
    if (this.stats.transcriptions % 5 === 0) {
      console.log('🎤 Whisper Performance Stats:', {
        total: this.stats.transcriptions,
        errors: this.stats.errors,
        timeouts: this.stats.timeouts,
        avgTime: Math.round(this.stats.averageProcessingTime) + 'ms',
        errorRate: ((this.stats.errors / this.stats.transcriptions) * 100).toFixed(1) + '%',
        timeoutRate: ((this.stats.timeouts / this.stats.transcriptions) * 100).toFixed(1) + '%'
      });
    }
  }
  
  // Публичный метод для получения статистики производительности
  getPerformanceStats() {
    return {
      ...this.stats,
      errorRate: this.stats.transcriptions > 0 ? (this.stats.errors / this.stats.transcriptions) * 100 : 0,
      timeoutRate: this.stats.transcriptions > 0 ? (this.stats.timeouts / this.stats.transcriptions) * 100 : 0
    };
  }

  private async withTimeout<T>(promise: Promise<T>, timeoutMs: number, errorMessage: string): Promise<T> {
    return new Promise((resolve, reject) => {
      const timeoutId = setTimeout(() => {
        reject(new Error(errorMessage));
      }, timeoutMs);

      promise
        .then((result) => {
          clearTimeout(timeoutId);
          resolve(result);
        })
        .catch((error) => {
          clearTimeout(timeoutId);
          reject(error);
        });
    });
  }

  private async cleanupTempFiles(files: string[]): Promise<void> {
    const cleanupPromises = files.map(async (file) => {
      try {
        if (fs.existsSync(file)) {
          await unlink(file);
          console.log(`Cleaned up temp file: ${path.basename(file)}`);
        }
      } catch (error) {
        console.warn(`Failed to cleanup temp file ${file}:`, (error as Error).message);
      }
    });

    await Promise.allSettled(cleanupPromises);
  }
}

export const voiceHandler = new VoiceHandler();