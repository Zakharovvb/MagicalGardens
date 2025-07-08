import { google } from 'googleapis';
import type { Event, InsertEvent } from '@shared/schema';

const SPREADSHEET_ID = '1ITKDS79mZt4Hvl77jYeEZVhDJTV9OzR-aP34jVSPtcw';
const MAIN_SHEET = 'Актуальный текущий репертуар';
const RANGE = `${MAIN_SHEET}!A:L`;

interface SheetRow {
  title: string;
  artist: string;
  date: string;
  time: string;
  venue: string;
  description: string;
  priceRange: string;
  ageRestriction: string;
  genre: string;
  ticketUrl: string;
  imageUrl?: string;
  featured?: boolean;
}

export class GoogleSheetsService {
  private sheets;

  constructor() {
    this.sheets = google.sheets({
      version: 'v4',
      auth: process.env.GOOGLE_SHEETS_API_KEY
    });
  }

  async fetchEvents(): Promise<Event[]> {
    try {
      console.log('Fetching events from Google Sheets range:', RANGE);
      
      const response = await this.sheets.spreadsheets.values.get({
        spreadsheetId: SPREADSHEET_ID,
        range: RANGE,
      });

      const rows = response.data.values;
      if (!rows || rows.length === 0) {
        console.log('No data found in spreadsheet');
        return [];
      }

      console.log(`Found ${rows.length} rows in spreadsheet`);
      console.log('Header row:', rows[0]);

      // Skip header row
      const dataRows = rows.slice(1);
      const events: Event[] = [];

      dataRows.forEach((row, index) => {
        try {
          // Map spreadsheet columns based on the actual structure:
          // 0: Название мероприятия, 1: Дата, 2: Время, 3: Коллектив, 4: Место, 
          // 5: Билеты (URL), 6: Цена билетов, 7: АФИША (image), 8: Возрастное ограничение, 
          // 9: Ссылка, 10: Описание, 11: Column 13
          const event: Event = {
            id: index + 1,
            title: row[0] || '',
            artist: row[3] || 'Хабаровская краевая филармония', // Коллектив
            date: this.formatDate(row[1]) || '', // Дата
            time: row[2] || '', // Время
            venue: row[4] || '', // Место
            description: this.cleanDescription(row[10]) || '', // Описание
            priceRange: row[6] || '', // Цена билетов
            ageRestriction: row[8] || '0+', // Возрастное ограничение
            genre: this.extractGenre(row[0], row[10]), // Extract from title/description
            ticketUrl: row[5] || 'https://phildv.ru', // Билеты URL
            imageUrl: row[7] || null, // АФИША
            featured: false, // Default to false for now
          };

          // Only add events with required fields
          if (event.title && event.artist && event.date) {
            events.push(event);
          }
        } catch (error) {
          console.error(`Error processing row ${index + 1}:`, error);
        }
      });

      console.log(`Fetched ${events.length} events from Google Sheets`);
      return events;
    } catch (error) {
      console.error('Error fetching data from Google Sheets:', error);
      throw new Error('Failed to fetch events from Google Sheets');
    }
  }

  private cleanDescription(description: string): string {
    if (!description) return '';
    // Remove extra whitespace and line breaks, keep basic formatting
    return description.replace(/\n\n+/g, '\n').trim();
  }

  private extractGenre(title: string, description: string): string {
    const text = `${title} ${description}`.toLowerCase();
    
    if (text.includes('рок') || text.includes('rock')) return 'рок';
    if (text.includes('джаз') || text.includes('jazz')) return 'джаз';
    if (text.includes('классик') || text.includes('симфон')) return 'классика';
    if (text.includes('детск') || text.includes('семейн')) return 'детские';
    if (text.includes('фолк') || text.includes('народн')) return 'фолк';
    if (text.includes('дискотек') || text.includes('танц')) return 'танцевальная';
    if (text.includes('опер')) return 'опера';
    if (text.includes('камерн')) return 'камерная музыка';
    
    return 'концерт';
  }

  private formatDate(dateStr: string): string {
    if (!dateStr) return '';
    
    try {
      // Handle Russian date formats like "2 июля 2025"
      const monthMap: { [key: string]: number } = {
        'январь': 1, 'января': 1,
        'февраль': 2, 'февраля': 2,
        'март': 3, 'марта': 3,
        'апрель': 4, 'апреля': 4,
        'май': 5, 'мая': 5,
        'июнь': 6, 'июня': 6,
        'июль': 7, 'июля': 7,
        'август': 8, 'августа': 8,
        'сентябрь': 9, 'сентября': 9,
        'октябрь': 10, 'октября': 10,
        'ноябрь': 11, 'ноября': 11,
        'декабрь': 12, 'декабря': 12,
      };

      // Try to parse Russian date format first
      const russianDateMatch = dateStr.match(/(\d{1,2})\s+(\w+)\s+(\d{4})/);
      if (russianDateMatch) {
        const [, day, monthName, year] = russianDateMatch;
        const month = monthMap[monthName.toLowerCase()];
        if (month) {
          const date = new Date(parseInt(year), month - 1, parseInt(day));
          return date.toISOString().split('T')[0];
        }
      }

      // Fallback to other formats
      if (dateStr.includes('.')) {
        const [day, month, year] = dateStr.split('.');
        const date = new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
        return date.toISOString().split('T')[0];
      } else if (dateStr.includes('/')) {
        const [day, month, year] = dateStr.split('/');
        const date = new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
        return date.toISOString().split('T')[0];
      } else if (dateStr.includes('-')) {
        return dateStr; // Already in YYYY-MM-DD format
      }

      return dateStr; // Return as-is if format is unclear
    } catch (error) {
      console.error('Error formatting date:', dateStr, error);
      return dateStr;
    }
  }

  async fetchEventsFromSheet(sheetName: string): Promise<Event[]> {
    try {
      console.log(`Fetching events from Google Sheets sheet: ${sheetName}`);
      
      const response = await this.sheets.spreadsheets.values.get({
        spreadsheetId: SPREADSHEET_ID,
        range: `${sheetName}!A:L`,
      });

      const rows = response.data.values;
      if (!rows || rows.length === 0) {
        console.log(`No data found in sheet: ${sheetName}`);
        return [];
      }

      console.log(`Found ${rows.length} rows in sheet: ${sheetName}`);

      // Skip header row
      const dataRows = rows.slice(1);
      const events: Event[] = [];

      dataRows.forEach((row, index) => {
        try {
          const event: Event = {
            id: index + 1,
            title: row[0] || '',
            artist: row[3] || 'Хабаровская краевая филармония',
            date: this.formatDate(row[1]) || '',
            time: row[2] || '',
            venue: row[4] || '',
            description: this.cleanDescription(row[10]) || '',
            priceRange: row[6] || '',
            ageRestriction: row[8] || '0+',
            genre: this.extractGenre(row[0], row[10]),
            ticketUrl: row[5] || 'https://phildv.ru',
            imageUrl: row[7] || null,
            featured: false,
          };

          if (event.title && event.artist && event.date) {
            events.push(event);
          }
        } catch (error) {
          console.error(`Error processing row ${index} in sheet ${sheetName}:`, error);
        }
      });

      console.log(`Fetched ${events.length} events from sheet: ${sheetName}`);
      return events;
    } catch (error) {
      console.error(`Error fetching events from sheet ${sheetName}:`, error);
      return [];
    }
  }

  async fetchPushkinCardEvents(): Promise<Event[]> {
    return this.fetchEventsFromSheet('Пушкинская карта');
  }

  async fetchChildrenEvents(): Promise<Event[]> {
    return this.fetchEventsFromSheet('Детские концерты');
  }

  async testConnection(): Promise<boolean> {
    try {
      const response = await this.sheets.spreadsheets.get({
        spreadsheetId: SPREADSHEET_ID,
      });
      
      console.log('Successfully connected to Google Sheets:', response.data.properties?.title);
      return true;
    } catch (error) {
      console.error('Failed to connect to Google Sheets:', error);
      return false;
    }
  }
}

export const googleSheetsService = new GoogleSheetsService();