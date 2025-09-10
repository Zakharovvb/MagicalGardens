# Replit.md

## Overview
This is a full-stack web application for the Khabarovsk Krai Philharmonic Hall (Хабаровская краевая филармония). It features an AI-powered chat interface designed to help users discover events and assist with ticket information. The application provides a conversational interface for finding concerts, performances, and cultural events, and includes capabilities for contact management and newsletter subscriptions. The project aims to provide an accessible and intuitive way for users to engage with the philharmonic's offerings, leveraging AI to enhance the user experience in event discovery and information retrieval.

## User Preferences
Preferred communication style: Simple, everyday language.

## System Architecture
The application is built with a modern full-stack architecture. The UI/UX emphasizes a professional and elegant design, matching the philharmonic's official website with a sophisticated color palette (navy blue, gold accents, cream backgrounds), custom CSS, and Google Fonts (Playfair Display, Inter).

### Frontend
- **Framework**: React 18 with TypeScript.
- **Build Tool**: Vite.
- **Routing**: Wouter.
- **UI Library**: Radix UI primitives with shadcn/ui components.
- **Styling**: Tailwind CSS with custom CSS variables.
- **State Management**: TanStack Query (React Query).
- **Form Handling**: React Hook Form with Zod validation.

### Backend
- **Runtime**: Node.js with Express.js.
- **Language**: TypeScript with ES modules.
- **Data Storage**: In-memory storage with Google Sheets integration.
- **Session Management**: Express sessions.

### Key Features and Implementations
- **AI Chat Interface**: Conversational AI for event discovery, customer support, and FAQ. Supports natural language processing for event queries with filters (date, time, genre, artists, venue). Includes quick actions, rich event card display, and contact/newsletter modals.
- **Data Management**: Live event data sourced from Google Sheets ("Каталог программ на стационаре") with automatic parsing of Russian date formats and genre classification. Supports multiple worksheets for categories like "Pushkin Card" and "Children's Concerts."
- **API**: RESTful endpoints for event search, Google Sheets synchronization, and contact management.
- **Intelligent Query Processing**: Advanced natural language understanding with synonym expansion for orchestras, genres, performers, and temporal terms (e.g., "сегодня," "выходные"). Supports composite queries (e.g., "хочу купить билеты на выходные"). Features a cascading clarification system for multi-stage search refinement (month then genre/artist) to prevent information overload.
- **Voice Recognition**: Enhanced Russian language support using the Whisper-small model, with automatic text cleanup and specialized handling for children's events and musical terms.
- **Bot Behavior**: Incorporates politeness and conversational flow, with intelligent greetings, thank you/goodbye recognition, and context retention for "show all" queries.
- **Search Filtering**: Comprehensive filters for time of day, venue, and price range. Includes precise genre filtering with white and black lists, and priority word processing for specific event types (e.g., "спектакль").
- **Event Sorting**: All event displays are sorted chronologically by date and time.
- **Statistics Tracking**: Comprehensive PostgreSQL database schema for usage analytics, tracking interactions, query types, and performance metrics.

## External Dependencies
- **Data Source**: Google Sheets API
- **Database**: Neon PostgreSQL serverless database (for statistics)
- **UI**: Radix UI, shadcn/ui, Tailwind CSS
- **Utilities**: date-fns, clsx, Zod, Drizzle Kit
- **Voice Recognition**: Whisper-small model
- **Text-to-Speech**: Google Cloud Text-to-Speech API, ttsMP3.com (AWS Polly backend)
- **AI Consultation**: OpenRouter.ai (for music consultation feature)
- **Deployment**: Replit integration for development and deployment.