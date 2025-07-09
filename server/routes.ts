import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertContactSchema, insertMessageSchema } from "@shared/schema";
import { statsService } from "./stats-service";

export async function registerRoutes(app: Express): Promise<Server> {
  // Events API
  app.get("/api/events", async (req, res) => {
    try {
      const events = await storage.getAllEvents();
      res.json(events);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch events" });
    }
  });

  app.get("/api/events/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const event = await storage.getEvent(id);
      if (!event) {
        return res.status(404).json({ error: "Event not found" });
      }
      res.json(event);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch event" });
    }
  });

  // Search events
  app.post("/api/events/search", async (req, res) => {
    try {
      const { query, filters } = req.body;
      const events = await storage.searchEvents(query || "", filters);
      res.json(events);
    } catch (error) {
      res.status(500).json({ error: "Failed to search events" });
    }
  });

  // Refresh events from Google Sheets
  app.post("/api/events/refresh", async (req, res) => {
    try {
      await storage.refreshEventsFromGoogleSheets();
      const events = await storage.getAllEvents();
      res.json({ 
        message: "Events successfully refreshed from Google Sheets", 
        count: events.length 
      });
    } catch (error) {
      console.error('Error refreshing events:', error);
      res.status(500).json({ error: "Failed to refresh events from Google Sheets" });
    }
  });

  // Messages API
  app.get("/api/messages", async (req, res) => {
    try {
      const messages = await storage.getAllMessages();
      res.json(messages);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch messages" });
    }
  });

  app.post("/api/messages", async (req, res) => {
    try {
      const validatedMessage = insertMessageSchema.parse(req.body);
      const message = await storage.createMessage(validatedMessage);
      res.status(201).json(message);
    } catch (error) {
      res.status(400).json({ error: "Invalid message data" });
    }
  });

  // Process chat message and generate bot response
  app.post("/api/chat", async (req, res) => {
    try {
      const { message } = req.body;
      
      // Save user message
      await storage.createMessage({
        content: message,
        isBot: false,
      });

      // Process message and search for events
      const searchResults = await storage.searchEvents(message);
      
      // Generate bot response based on results
      let botResponse = "";
      
      if (searchResults.length === 0) {
        botResponse = `Извините, по вашему запросу "${message}" мероприятий не найдено. Возможно, вас заинтересуют наши ближайшие мероприятия или вы можете подписаться на обновления афиши.`;
      } else if (searchResults.length === 1) {
        const event = searchResults[0];
        botResponse = `Найдено мероприятие: "${event.title}" - ${event.artist}. Дата: ${event.date}, ${event.time} в ${event.venue}. ${event.description} Цены: ${event.priceRange}. Возрастное ограничение: ${event.ageRestriction}.`;
      } else {
        botResponse = `Найдено ${searchResults.length} мероприятий по вашему запросу. Можете уточнить, что вас интересует больше: конкретная дата, исполнитель или ценовая категория?`;
      }

      // Save bot response
      await storage.createMessage({
        content: botResponse,
        isBot: true,
      });

      res.json({
        response: botResponse,
        events: searchResults,
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to process chat message" });
    }
  });

  // Contacts API
  app.post("/api/contacts", async (req, res) => {
    try {
      const validatedContact = insertContactSchema.parse(req.body);
      
      // Check if contact already exists
      const existingContact = await storage.getContactByEmail(validatedContact.email);
      if (existingContact) {
        return res.status(409).json({ error: "Contact already exists" });
      }

      const contact = await storage.createContact(validatedContact);
      res.status(201).json({ message: "Спасибо за подписку! Мы будем присылать вам информацию о новых мероприятиях." });
    } catch (error) {
      res.status(400).json({ error: "Invalid contact data" });
    }
  });

  // Statistics API
  app.get("/api/stats", async (req, res) => {
    try {
      const stats = await statsService.getGeneralStats();
      res.json(stats);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch stats" });
    }
  });

  app.get("/api/stats/admin", async (req, res) => {
    try {
      const adminStats = await statsService.getAdminStats();
      res.json(adminStats);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch admin stats" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
