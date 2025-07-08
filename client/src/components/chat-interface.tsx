import { useState, useRef, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EventCard } from "./event-card";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { generateBotResponse, checkForFAQKeywords } from "@/lib/event-search";
import { Music, Settings, Filter, Send, Phone, Mail, Clock, Users, Calendar, MapPin, RefreshCw } from "lucide-react";
import type { Event, Message } from "@shared/schema";

interface ChatInterfaceProps {
  onShowContact: () => void;
  onShowNewsletter: () => void;
}

interface ChatMessage {
  id: string;
  content: string;
  isBot: boolean;
  timestamp: Date;
  events?: Event[];
}

export function ChatInterface({ onShowContact, onShowNewsletter }: ChatInterfaceProps) {
  const [message, setMessage] = useState("");
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      content: `🏛️ Хабаровская краевая филармония

Добро пожаловать в мир высокого искусства!

✨ Ваш персональный консультант по культурным событиям:

🎼 Классическая музыка — симфонические концерты ДВАСО
🎸 Современные программы — рок, джаз, кроссовер  
🌟 Семейные события — детские программы и спектакли
🎯 Пушкинская карта — льготные билеты для молодежи

Найдите свой идеальный вечер в филармонии!
Напишите жанр или используйте меню ниже ⬇️`,
      isBot: true,
      timestamp: new Date(),
    }
  ]);
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState({
    genre: "",
    venue: "",
    date: "",
  });
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [chatMessages]);

  const chatMutation = useMutation({
    mutationFn: async (userMessage: string) => {
      console.log('🔍 Processing message:', userMessage);
      
      // Сначала проверяем FAQ
      const faqResponse = checkForFAQKeywords(userMessage);
      if (faqResponse) {
        console.log('📝 FAQ response found');
        return { response: faqResponse, events: [] };
      }
      
      console.log('🌐 Making API request...');
      // Если не FAQ, то ищем события
      const response = await apiRequest("POST", "/api/events/search", { 
        query: userMessage, 
        filters: {}
      });
      const events = await response.json();
      console.log('📊 API response:', events.length, 'events found');
      
      // Генерируем ответ с учетом найденных событий
      const botResponse = generateBotResponse(userMessage, events);
      console.log('🤖 Bot response:', botResponse);
      return { response: botResponse, events };
    },
    onSuccess: (data) => {
      console.log('✅ Chat search successful:', data);
      const botMessage: ChatMessage = {
        id: Date.now().toString(),
        content: data.response,
        isBot: true,
        timestamp: new Date(),
        events: data.events || [],
      };
      // Убираем сообщение о загрузке и добавляем результат
      setChatMessages(prev => {
        const filtered = prev.filter(msg => !msg.id.startsWith('loading-'));
        return [...filtered, botMessage];
      });
    },
    onError: (error) => {
      console.error('❌ Chat search failed:', error);
      const errorMessage: ChatMessage = {
        id: Date.now().toString(),
        content: `❌ Произошла ошибка при поиске: ${error.message}. Попробуйте еще раз или обратитесь к оператору по телефону +7 (4212) 32-93-11`,
        isBot: true,
        timestamp: new Date(),
      };
      // Убираем сообщение о загрузке и добавляем ошибку
      setChatMessages(prev => {
        const filtered = prev.filter(msg => !msg.id.startsWith('loading-'));
        return [...filtered, errorMessage];
      });
    },
  });

  const quickSearchMutation = useMutation({
    mutationFn: async (query: string) => {
      // Сначала проверяем FAQ
      const faqResponse = checkForFAQKeywords(query);
      if (faqResponse) {
        return { response: faqResponse, events: [] };
      }
      
      // Если не FAQ, то ищем события
      const response = await apiRequest("POST", "/api/events/search", { 
        query, 
        filters: Object.keys(filters).reduce((acc, key) => {
          if (filters[key as keyof typeof filters]) {
            acc[key] = filters[key as keyof typeof filters];
          }
          return acc;
        }, {} as any)
      });
      const events = await response.json();
      
      // Генерируем ответ с учетом найденных событий
      const botResponse = generateBotResponse(query, events);
      return { response: botResponse, events };
    },
    onSuccess: (data) => {
      const botMessage: ChatMessage = {
        id: Date.now().toString(),
        content: data.response,
        isBot: true,
        timestamp: new Date(),
        events: data.events || [],
      };
      setChatMessages(prev => [...prev, botMessage]);
    },
  });

  const handleSendMessage = () => {
    if (!message.trim()) return;

    console.log('📱 Sending message:', message);
    const userMessage: ChatMessage = {
      id: Date.now().toString(),
      content: message,
      isBot: false,
      timestamp: new Date(),
    };

    setChatMessages(prev => [...prev, userMessage]);
    console.log('🔄 Starting chat mutation...');
    
    // Добавляем сообщение о загрузке
    const loadingMessage: ChatMessage = {
      id: 'loading-' + Date.now().toString(),
      content: '🔍 Ищу информацию...',
      isBot: true,
      timestamp: new Date(),
    };
    setChatMessages(prev => [...prev, loadingMessage]);
    
    chatMutation.mutate(message);
    setMessage("");
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleQuickSearch = (query: string) => {
    const userMessage: ChatMessage = {
      id: Date.now().toString(),
      content: query,
      isBot: false,
      timestamp: new Date(),
    };
    setChatMessages(prev => [...prev, userMessage]);
    quickSearchMutation.mutate(query);
  };

  const refreshEventsMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/events/refresh", {});
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Успешно!",
        description: `Данные обновлены. Загружено ${data.count} мероприятий.`,
      });
      // Invalidate events cache to trigger refetch
      queryClient.invalidateQueries({ queryKey: ['/api/events'] });
    },
    onError: (error) => {
      toast({
        title: "Ошибка",
        description: "Не удалось обновить данные. Попробуйте позже.",
        variant: "destructive",
      });
    },
  });

  return (
    <div className="flex flex-col h-screen max-w-4xl mx-auto chat-container">
      {/* Header */}
      <header className="philharmonic-header p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <div className="w-12 h-12 bg-gradient-to-br from-yellow-400 to-yellow-500 rounded-full flex items-center justify-center border-2 border-yellow-300 shadow-lg">
              <Music className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="philharmonic-logo text-xl">Хабаровская филармония</h1>
              <p className="text-yellow-200 text-sm">Консультант • В сети</p>
            </div>
          </div>
          <div className="flex space-x-2">
            <Button 
              variant="ghost" 
              size="icon" 
              className="text-yellow-200 hover:text-white hover:bg-white/20 transition-colors"
              onClick={() => refreshEventsMutation.mutate()}
              disabled={refreshEventsMutation.isPending}
              title="Обновить мероприятия из Google Таблиц"
            >
              <RefreshCw className={`w-5 h-5 ${refreshEventsMutation.isPending ? 'animate-spin' : ''}`} />
            </Button>
            <Button variant="ghost" size="icon" className="text-yellow-200 hover:text-white hover:bg-white/20 transition-colors">
              <Settings className="w-6 h-6" />
            </Button>
          </div>
        </div>
      </header>

      {/* Chat Messages Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {chatMessages.map((msg) => (
          <div key={msg.id} className={`flex items-start space-x-3 ${!msg.isBot ? 'justify-end' : ''}`}>
            {msg.isBot && (
              <div className="w-10 h-10 bg-gradient-to-br from-yellow-400 to-yellow-500 rounded-full flex items-center justify-center flex-shrink-0 border-2 border-yellow-300 shadow-sm">
                <Music className="w-5 h-5 text-white" />
              </div>
            )}
            
            <div className={`max-w-2xl ${msg.isBot ? 'chat-message-bot' : 'chat-message-user'} rounded-lg p-4`}>
              <p className={msg.isBot ? "text-gray-800" : "text-white"}>{msg.content}</p>
              
              {msg.events && msg.events.length > 0 && (
                <div className="mt-4 space-y-3">
                  {msg.events.map((event) => (
                    <EventCard key={event.id} event={event} />
                  ))}
                </div>
              )}
            </div>

            {!msg.isBot && (
              <div className="w-8 h-8 bg-gray-300 rounded-full flex items-center justify-center flex-shrink-0">
                <Users className="w-4 h-4 text-gray-600" />
              </div>
            )}
          </div>
        ))}
        
        {(chatMutation.isPending || quickSearchMutation.isPending) && (
          <div className="flex items-start space-x-3">
            <div className="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center flex-shrink-0">
              <Music className="w-4 h-4 text-white" />
            </div>
            <div className="chat-message-bot rounded-lg p-4">
              <p className="text-gray-800">Ищу мероприятия<span className="loading-dots"></span></p>
            </div>
          </div>
        )}
        
        <div ref={messagesEndRef} />
      </div>

      {/* Search Filters */}
      {showFilters && (
        <div className="border-t border-gray-200 bg-gray-50 p-4">
          <h3 className="font-medium text-gray-900 mb-3">Фильтры поиска</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <Select value={filters.genre} onValueChange={(value) => setFilters(prev => ({ ...prev, genre: value }))}>
              <SelectTrigger>
                <SelectValue placeholder="Все жанры" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">Все жанры</SelectItem>
                <SelectItem value="классика">Классика</SelectItem>
                <SelectItem value="джаз">Джаз</SelectItem>
                <SelectItem value="фолк">Фолк</SelectItem>
                <SelectItem value="детские">Детские</SelectItem>
              </SelectContent>
            </Select>

            <Select value={filters.venue} onValueChange={(value) => setFilters(prev => ({ ...prev, venue: value }))}>
              <SelectTrigger>
                <SelectValue placeholder="Все залы" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">Все залы</SelectItem>
                <SelectItem value="Большой зал">Большой зал</SelectItem>
                <SelectItem value="Камерный зал">Камерный зал</SelectItem>
                <SelectItem value="Малый зал">Малый зал</SelectItem>
              </SelectContent>
            </Select>

            <Input
              type="date"
              value={filters.date}
              onChange={(e) => setFilters(prev => ({ ...prev, date: e.target.value }))}
              className="border-gray-300"
            />
          </div>
        </div>
      )}

      {/* Quick FAQ Buttons */}
      <div className="border-t border-gray-200 p-3 bg-gray-50">
        <div className="flex flex-wrap gap-2 justify-center">
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleQuickSearch("билеты")}
            className="text-xs px-2 py-1"
          >
            🎫 Билеты
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleQuickSearch("контакты")}
            className="text-xs px-2 py-1"
          >
            📞 Контакты
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleQuickSearch("адрес")}
            className="text-xs px-2 py-1"
          >
            📍 Адрес
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleQuickSearch("режим работы")}
            className="text-xs px-2 py-1"
          >
            🕐 Время работы
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleQuickSearch("оператор")}
            className="text-xs px-2 py-1"
          >
            👨‍💼 Оператор
          </Button>
        </div>
      </div>

      {/* Chat Input */}
      <div className="border-t border-gray-200 p-4 bg-white">
        <div className="flex items-center space-x-3">
          <Button 
            variant="ghost" 
            size="icon"
            onClick={() => setShowFilters(!showFilters)}
            className="text-gray-400 hover:text-gray-600"
          >
            <Filter className="w-5 h-5" />
          </Button>
          
          <div className="flex-1">
            <Input
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder="Введите ваш запрос (например: рок, дискотека 90-х, билеты)..."
              className="rounded-full"
              disabled={chatMutation.isPending}
            />
          </div>
          
          <Button 
            onClick={handleSendMessage}
            disabled={chatMutation.isPending || !message.trim()}
            className="bg-blue-500 hover:bg-blue-600 rounded-full"
            size="icon"
          >
            {chatMutation.isPending ? (
              <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
            ) : (
              <Send className="w-5 h-5" />
            )}
          </Button>
        </div>
      </div>

      {/* Quick Actions Sidebar */}
      <div className="hidden lg:block fixed right-4 top-1/2 transform -translate-y-1/2">
        <Card className="max-w-xs">
          <CardContent className="p-4">
            <h4 className="font-medium text-gray-900 mb-3">Быстрые действия</h4>
            <div className="space-y-2">
              <Button 
                variant="ghost" 
                className="w-full justify-start text-sm h-auto p-2"
                onClick={() => handleQuickSearch("рок")}
              >
                🎸 Рок концерты
              </Button>
              <Button 
                variant="ghost" 
                className="w-full justify-start text-sm h-auto p-2"
                onClick={() => handleQuickSearch("дискотека 90-х")}
              >
                💿 Дискотека 90-х
              </Button>
              <Button 
                variant="ghost" 
                className="w-full justify-start text-sm h-auto p-2"
                onClick={() => handleQuickSearch("билеты")}
              >
                🎫 Как купить билеты
              </Button>
              <Button 
                variant="ghost" 
                className="w-full justify-start text-sm h-auto p-2"
                onClick={() => handleQuickSearch("контакты")}
              >
                📞 Контакты и адреса
              </Button>
              <Button 
                variant="ghost" 
                className="w-full justify-start text-sm h-auto p-2"
                onClick={() => handleQuickSearch("оператор")}
              >
                👨‍💼 Связь с оператором
              </Button>
              <Button 
                variant="ghost" 
                className="w-full justify-start text-sm h-auto p-2"
                onClick={() => handleQuickSearch("режим работы")}
              >
                🕐 Время работы
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
