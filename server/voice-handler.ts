import { pipeline } from '@xenova/transformers';
import fs from 'fs';
import path from 'path';
import { promisify } from 'util';

const writeFile = promisify(fs.writeFile);
const unlink = promisify(fs.unlink);

export class VoiceHandler {
  private whisperPipeline: any = null;
  private isInitializing = false;

  async initializeWhisper() {
    if (this.whisperPipeline || this.isInitializing) {
      return;
    }

    this.isInitializing = true;
    try {
      console.log('Initializing Whisper model...');
      // Используем маленькую модель для быстрой работы
      this.whisperPipeline = await pipeline(
        'automatic-speech-recognition',
        'Xenova/whisper-small',
        { revision: 'main' }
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

    // Создаем временный файл для аудио
    const tempFileName = `temp_audio_${Date.now()}.ogg`;
    const tempFilePath = path.join('/tmp', tempFileName);

    try {
      // Сохраняем аудио в временный файл
      await writeFile(tempFilePath, audioBuffer);

      // Транскрибируем аудио
      console.log('Transcribing audio...');
      const result = await this.whisperPipeline(tempFilePath, {
        language: 'russian', // Указываем русский язык
        return_timestamps: false
      });

      console.log('Transcription result:', result);
      return result.text || '';

    } catch (error) {
      console.error('Error transcribing audio:', error);
      throw new Error('Не удалось распознать голосовое сообщение');
    } finally {
      // Удаляем временный файл
      try {
        await unlink(tempFilePath);
      } catch (unlinkError) {
        console.warn('Failed to delete temp file:', unlinkError);
      }
    }
  }

  async generateSpeech(text: string): Promise<Buffer> {
    // Пока используем заглушку для генерации речи
    // Позже можно добавить espeak-ng или другой TTS
    throw new Error('Speech generation not implemented yet');
  }
}

export const voiceHandler = new VoiceHandler();