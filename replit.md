# Replit.md

## Overview

This is a full-stack web application for a Russian Philharmonic Hall (Хабаровская краевая филармония) featuring an AI-powered chat interface for event discovery and ticket assistance. The application provides a conversational interface to help users find concerts, performances, and cultural events, with capabilities for contact management and newsletter subscriptions.

## System Architecture

The application follows a modern full-stack architecture with clear separation between client and server:

### Frontend Architecture
- **Framework**: React 18 with TypeScript
- **Build Tool**: Vite for development and production builds
- **Routing**: Wouter for lightweight client-side routing
- **UI Library**: Radix UI primitives with shadcn/ui components
- **Styling**: Tailwind CSS with custom CSS variables for theming
- **State Management**: TanStack Query (React Query) for server state
- **Form Handling**: React Hook Form with Zod validation

### Backend Architecture
- **Runtime**: Node.js with Express.js server
- **Language**: TypeScript with ES modules
- **Database**: PostgreSQL with Drizzle ORM
- **Database Provider**: Neon Database (@neondatabase/serverless)
- **Session Management**: PostgreSQL-based sessions (connect-pg-simple)

## Key Components

### Chat Interface System
- **Primary Interface**: Conversational AI assistant for event discovery
- **Event Search**: Natural language processing for event queries with filters
- **Event Cards**: Rich display of concert information with ticket purchasing
- **Modal System**: Contact information and newsletter subscription overlays

### Database Schema
- **Events Table**: Stores concert and performance information
- **Messages Table**: Chat history and bot responses
- **Contacts Table**: Newsletter subscribers and contact information

### API Architecture
- **RESTful Endpoints**: Standard HTTP methods for CRUD operations
- **Event Search**: POST /api/events/search with query and filter support
- **Contact Management**: Newsletter subscription handling
- **Message History**: Chat conversation persistence

## Data Flow

1. **User Interaction**: Users interact through the chat interface
2. **Query Processing**: Natural language queries are parsed for search terms and filters
3. **Database Query**: Filtered searches against the events database
4. **Response Generation**: Event results are formatted and displayed as cards
5. **Ticket Integration**: External ticket purchasing through provided URLs
6. **Contact Capture**: Newsletter subscriptions stored in contacts table

## External Dependencies

### Production Dependencies
- **UI Components**: Extensive Radix UI ecosystem for accessible components
- **Database**: Neon PostgreSQL serverless database
- **Utilities**: date-fns for date handling, clsx for conditional styling
- **Validation**: Zod schema validation with Drizzle integration

### Development Tools
- **Type Safety**: Full TypeScript coverage across client and server
- **Build Pipeline**: Vite with React plugin and runtime error handling
- **Database Management**: Drizzle Kit for migrations and schema management

## Deployment Strategy

### Build Process
- **Client Build**: Vite builds React application to `dist/public`
- **Server Build**: esbuild bundles Express server to `dist/index.js`
- **Database Migrations**: Drizzle handles schema changes and migrations

### Environment Configuration
- **Database URL**: Required environment variable for PostgreSQL connection
- **Development Mode**: Hot module reloading with Vite middleware
- **Production Mode**: Static file serving with Express

### Replit Integration
- **Development Banner**: Automatic Replit branding in development
- **Cartographer Plugin**: Replit code intelligence integration
- **Runtime Error Overlay**: Enhanced debugging experience

## Changelog

```
Changelog:
- June 29, 2025. Initial setup
```

## User Preferences

```
Preferred communication style: Simple, everyday language.
```