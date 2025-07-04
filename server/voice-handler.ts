import { pipeline } from '@xenova/transformers';
import fs from 'fs';
import path from 'path';
import { promisify } from 'util';
import ffmpeg from 'fluent-ffmpeg';
import { decode } from 'wav-decoder';
import OpenAI from 'openai';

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
  private isInitializing = false;
  private openai?: OpenAI;

  constructor() {
    // Создаем OpenAI клиент только если ключ доступен
    if (process.env.OPENAI_API_KEY) {
      this.openai = new OpenAI({
        apiKey: process.env.OPENAI_API_KEY,
      });
    }
  }

  async initializeWhisper() {
    if (this.whisperPipeline || this.isInitializing) {
      return;
    }

    this.isInitializing = true;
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
      throw error;
    } finally {
      this.isInitializing = false;
    }
  }

  async transcribeAudio(audioBuffer: Buffer): Promise<string> {
    if (!this.whisperPipeline) {
      await this.initializeWhisper();
    }

    // Создаем временные файлы
    const tempOgaFile = path.join('/tmp', `temp_audio_${Date.now()}.oga`);
    const tempWavFile = path.join('/tmp', `temp_audio_${Date.now()}.wav`);

    try {
      // Сохраняем исходный файл
      await writeFile(tempOgaFile, audioBuffer);
      console.log('Converting OGA to WAV...');

      // Конвертируем OGA в WAV для Whisper
      await this.convertAudioToWav(tempOgaFile, tempWavFile);
      
      // Читаем WAV файл и декодируем
      const wavBuffer = await fs.promises.readFile(tempWavFile);
      console.log('Decoding WAV file...');
      
      const audioData = await decode(wavBuffer);
      console.log('Audio decoded:', { 
        sampleRate: audioData.sampleRate, 
        channels: audioData.numberOfChannels,
        length: audioData.length 
      });
      
      // Преобразуем в Float32Array для Whisper
      const audioArray = new Float32Array(audioData.channelData[0]);
      console.log('Transcribing audio...');
      
      // Передаем Float32Array с принудительным указанием русского языка
      const result = await this.whisperPipeline(audioArray, {
        language: 'ru', // Короткий код языка
        task: 'transcribe',
        return_timestamps: false
      });

      console.log('Transcription result:', result);
      
      // Очищаем текст от знаков препинания и лишних пробелов
      let cleanText = result.text || '';
      cleanText = cleanText
        .replace(/[.,!?;:()«»""''`~]/g, '') // Убираем знаки препинания
        .replace(/\s+/g, ' ') // Заменяем множественные пробелы на одинарные
        .trim(); // Убираем пробелы в начале и конце
      
      console.log('Cleaned transcription:', cleanText);
      return cleanText;

    } catch (error) {
      console.error('Error transcribing audio:', error);
      throw new Error('Не удалось распознать голосовое сообщение');
    } finally {
      // Удаляем временные файлы
      try {
        await unlink(tempOgaFile);
        await unlink(tempWavFile);
      } catch (unlinkError) {
        console.warn('Failed to delete temp files:', unlinkError);
      }
    }
  }

  private convertAudioToWav(inputFile: string, outputFile: string): Promise<void> {
    return new Promise((resolve, reject) => {
      ffmpeg(inputFile)
        .toFormat('wav')
        .audioFrequency(16000) // Whisper работает лучше с 16kHz
        .audioChannels(1) // Моно
        .on('end', () => {
          console.log('Audio conversion completed');
          resolve();
        })
        .on('error', (error) => {
          console.error('Audio conversion error:', error);
          reject(error);
        })
        .save(outputFile);
    });
  }

  async generateSpeech(text: string): Promise<Buffer> {
    try {
      if (!process.env.OPENAI_API_KEY || !this.openai) {
        throw new Error('OpenAI API key not configured');
      }

      console.log('Generating speech for text:', text.substring(0, 100) + '...');
      
      const mp3 = await this.openai.audio.speech.create({
        model: "tts-1",
        voice: "nova", // Женский голос, хорошо подходит для русского языка
        input: text.substring(0, 4096), // OpenAI ограничивает до 4096 символов
        response_format: "mp3",
        speed: 1.0
      });

      const buffer = Buffer.from(await mp3.arrayBuffer());
      console.log('Speech generated successfully, size:', buffer.length);
      return buffer;
      
    } catch (error) {
      console.error('Error generating speech:', error);
      throw new Error('Не удалось сгенерировать голосовой ответ');
    }
  }
}

export const voiceHandler = new VoiceHandler();