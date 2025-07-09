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
- **Data Storage**: In-memory storage with Google Sheets integration
- **External Data Source**: Google Sheets API for live event data
- **Session Management**: Express sessions with memory store

## Key Components

### Chat Interface System
- **Primary Interface**: Conversational AI assistant for event discovery and customer support
- **Event Search**: Natural language processing for event queries with filters
- **FAQ System**: Automated responses to common questions (tickets, contacts, schedules)
- **Quick Actions**: Instant access buttons for frequent inquiries
- **Event Cards**: Rich display of concert information with ticket purchasing
- **Modal System**: Contact information and newsletter subscription overlays
- **Operator Transfer**: Direct contact information for complex inquiries

### Data Sources and Schema
- **Google Sheets Integration**: Live event data from "Каталог программ на стационаре" spreadsheet
  - Main sheet: "Актуальный текущий репертуар" with columns for event details
  - Automatic parsing of Russian date formats and genre classification
- **In-Memory Storage**: Events, chat messages, and contact information
- **Refresh Mechanism**: Manual and automatic data synchronization from Google Sheets

### API Architecture
- **RESTful Endpoints**: Standard HTTP methods for CRUD operations
- **Event Search**: POST /api/events/search with query and filter support
- **Google Sheets Sync**: POST /api/events/refresh for manual data refresh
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
- June 29, 2025. Initial setup with chat interface and sample events
- June 29, 2025. Integrated Google Sheets API for live event data from "Каталог программ на стационаре"
  - Added automatic data parsing for Russian date formats
  - Implemented genre classification based on event titles and descriptions
  - Added manual refresh functionality with UI button
  - Successfully connected to "Актуальный текущий репертуар" sheet (8 events loaded)
- June 30, 2025. Implemented comprehensive FAQ system and customer support features
  - Added knowledge base with official contact information from phildv.ru
  - Created automated responses for common inquiries (tickets, contacts, schedules, addresses)
  - Implemented operator transfer functionality with direct phone numbers
  - Added quick action buttons for instant access to frequent questions
  - Enhanced chat interface with FAQ integration and improved user experience
  - Fixed event search functionality to work with Google Sheets data
  - Added welcoming message with clear usage instructions
- June 30, 2025. Implemented Telegram bot integration
  - Added complete Telegram bot with user's custom token for @Zakh_007bot
  - Integrated all existing chat functionality (FAQ, event search, contact info)
  - Created custom keyboard with quick access buttons
  - Bot automatically starts with the web application
  - Full Russian language support with proper event card formatting
- July 01, 2025. Fixed Telegram bot deployment and connectivity issues
  - Resolved syntax errors in telegram-bot.ts (missing methods and class closing)
  - Fixed polling conflicts by implementing proper bot lifecycle management
  - Added comprehensive error handling and logging for debugging
  - Successfully connected bot to @Zakh_007bot with user's token
  - Bot now receives and responds to messages correctly
- July 02, 2025. Enhanced contact system and intelligent date/time recognition
  - Removed "Reception" from operator contacts and made phone numbers clickable
  - Removed voice recognition suggestions for mobile users
  - Added smart date parsing: "сегодня", "завтра", "выходные", "суббота", "воскресенье"
  - Implemented time of day filtering: "днем", "вечером", "утром"
  - Added audience type recognition: "детям", "семейный"
  - Enhanced search engine to support natural language temporal queries
  - Fixed Russian date parsing for Google Sheets format ("2 июля 2025")
  - Resolved mobile polling conflicts and completed smart query testing
  - Added specific date recognition: "6 июля", "27 августа", "5-го июля"
  - System now distinguishes between specific dates and month-wide searches
  - Implemented two-stage event card display: brief cards with "Details" button
  - Enhanced user experience with interactive event exploration
  - Streamlined interface: combined contact/info buttons into single "Связаться с нами" 
  - Added direct navigation links to Яндекс Карты and 2ГИС for concert hall location
- July 02, 2025. Enhanced bot with politeness and conversation support
  - Added intelligent greeting system with time-based responses (morning/afternoon/evening)
  - Implemented thank you and goodbye recognition with varied polite responses
  - Enhanced user experience with natural conversation flow
  - Added random response selection to avoid repetitive interactions
  - Prioritized polite responses before FAQ processing for better user engagement
- July 02, 2025. Added specialized event categories with dedicated buttons
  - Added "🎭 Пушкинская карта" button for Pushkin Card events from dedicated sheet
  - Added "👶 Для детей" button for children's events from "Детские концерты" sheet
  - Extended Google Sheets service to support multiple worksheets
  - Implemented dynamic data loading from different sheets based on user selection
  - Enhanced keyboard layout with 4 rows for better organization
- July 02, 2025. Implemented smart filtering system with refinement suggestions
  - Added intelligent query detection for general searches ("концерт", "да", "мероприятия")
  - Bot now asks clarifying questions when >3 results found instead of overwhelming users
  - Shows available dates, artists, genres, and venues for user selection
  - Added "show all" detection ("все", "покажи все", "всё") to bypass filtering when requested
  - Applied smart filtering to specialized category buttons (Pushkin Card, Children events)
  - Enhanced user experience by preventing information overload while maintaining full access
- July 02, 2025. Added contextual memory system for intelligent "show all" behavior
  - Implemented user context tracking for last query and results
  - "Все" now shows results from last category (Pushkin Card, Children, or general search)
  - Context preserved across different query types for natural conversation flow
  - Users can get all items from their last specific category rather than all events
  - Enhanced user experience with contextually aware responses
- July 02, 2025. Added dialog restart functionality
  - Added "🔄 Начало" button to restart conversation from beginning
  - Button clears user context and sends fresh welcome message
  - Provides easy way to reset conversation state and start over
  - Updated keyboard layout to include restart option alongside address button
  - Users can now easily return to initial state without typing /start command
- July 02, 2025. Implemented intelligent synonym expansion for search queries
  - Added comprehensive synonym mapping for orchestra names and musical terms
  - "ОРНИ" now expands to "русский оркестр народных инструментов"
  - "ДВАСО" expands to "дальневосточный академический симфонический оркестр"
  - Added genre synonyms (рок, джаз, классика) and general music terms
  - Enhanced search accuracy by matching common abbreviations and colloquialisms
  - System logs synonym applications for debugging and optimization
- July 02, 2025. Enhanced general query handling and synonym consistency
  - Fixed "концерты" query to trigger refinement suggestions when no direct results found
  - Added "русский оркестр" synonyms to match "ОРНИ" behavior for consistency
  - Expanded general query detection: "музыка", "программа", "репертуар", "афиша"
  - System now shows refinement options even when search yields no results
  - Improved user experience for broad informational queries
- July 02, 2025. Resolved synonym system conflicts and completed orchestra search functionality
  - Removed conflicting "филармония" information card that blocked orchestra searches
  - All orchestra synonyms now work correctly: ОРНИ, русский оркестр, народная музыка, народники
  - Added comprehensive synonym mapping for all orchestra name variations
  - Fixed FAQ interference with search queries through debugging and selective removal
  - Cleaned up code references to removed FAQ section to prevent LSP errors
  - System successfully finds concerts for Оркестр русских народных инструментов "РУССКИЙ ОРКЕСТР"
- July 02, 2025. Implemented administrative broadcast system for maintenance announcements
  - Added user ID tracking for all bot interactions
  - Created admin-only commands: /admin_broadcast, /admin_maintenance_on/off, /admin_stats
  - Enables mass notifications about technical maintenance before system downtime
  - Professional maintenance messages with contact information for urgent inquiries
  - Administrator can manage bot status and communicate with all users simultaneously
- July 02, 2025. Updated contact information format with social media links
  - Reformatted contact section to clean text without extra formatting symbols
  - Added VKontakte link: https://vk.com/phildv
  - Added Telegram channel link: https://t.me/filarmoniya_khv
  - Applied consistent formatting across web interface and Telegram bot
  - Contact information now displays exactly as specified by administration
- July 03, 2025. Enhanced voice recognition system for improved Russian language support
  - Upgraded from whisper-tiny to whisper-small model for better Russian speech recognition
  - Added automatic text cleanup to remove punctuation marks that interfere with search matching
  - Implemented specialized handling for children's events in voice messages
  - Added comprehensive synonyms for children-related keywords (детские, малыши, дошкольники, etc.)
  - Voice messages with children keywords now automatically redirect to "👶 Для детей" button
  - System successfully recognizes and processes Russian speech with high accuracy
  - All voice recognition logs both original and cleaned transcription for debugging
- July 03, 2025. Comprehensive synonym expansion and search optimization
  - Expanded synonym database with 100+ new entries covering orchestras, genres, and performers
  - Added real performer names from Google Sheets data (Плотникова, Глория, Николаева, Русу)
  - Enhanced orchestra recognition with full names and abbreviations (ОРНИ, ДВАСО, хоровая капелла)
  - Added geographical and cultural synonyms (Дальний Восток, народная музыка, фольклор)
  - Implemented compound phrase recognition for natural language queries
  - Added musical terminology (солист, дуэт, трио, квартет, ансамбль)
  - Fixed all TypeScript compilation errors and Set iteration issues
  - Enhanced search accuracy with genre-specific and context-aware synonyms
- July 03, 2025. Fixed "show all" query processing and improved voice recognition
  - Fixed checkForGoodbye function to prevent "покажи" from being recognized as "пока" (goodbye)
  - Expanded isShowAllQuery to recognize general concert requests like "покажите концерты"
  - Moved show all query check before polite responses to ensure proper event display
  - Voice messages saying "покажите концерты" now correctly show all event cards
  - Enhanced query processing priority: composite queries → show all → polite responses → FAQ → search
- July 03, 2025. Enhanced music genre recognition and updated repertoire information
  - Added comprehensive synonyms for rock music: металлика, queen, битлз, гранж, хард рок, панк, альтернатива
  - Added extensive jazz synonyms: блюз, свинг, бибоп, фьюжн, смут джаз, латин джаз, соул, фанк
  - Added crossover variations for typos: кросовер, кроссовэр, кросовэр, crossover, кросс-овер
  - Added voice recognition errors compensation: красавер, красовер, кросавер, кросэвер (voice misrecognition of "кроссовер")
  - Updated genre list as separate categories: рок-музыка, классическая музыка, кроссовер, камерная музыка, детские программы, пушкинская карта
  - Removed confusing parenthetical explanations to make categories clear and distinct
  - Bot now recognizes 100+ music-related terms including voice recognition errors and misspellings
- July 03, 2025. Implemented intelligent composite query prioritization for natural language searches
  - Added smart detection of composite queries containing both ticket keywords and search criteria
  - System now prioritizes event search over ticket information for queries like "хочу купить билеты на выходные"
  - Enhanced both text and voice message handling with context-aware routing
  - Improved user experience by showing relevant events instead of generic ticket purchase information
  - Composite queries bypass FAQ responses and proceed directly to intelligent event search
- July 03, 2025. Removed ticket button and functionality completely from bot interface
  - Deleted "🎫 Билеты" button from all keyboard layouts (main menu and restart dialog)
  - Removed handleBillets function and all references to ticket-specific responses
  - Streamlined interface to focus on event search and discovery rather than ticket purchasing
  - All ticket-related queries now redirect to event search for better user experience
  - Simplified bot workflow by removing redundant ticket information display
- July 03, 2025. Fixed composite query prioritization and symphony orchestra recognition
  - Moved composite query detection before polite response processing for better search priority
  - Fixed "билеты на выходные" to show event cards instead of contact information
  - Enhanced symphony orchestra synonyms to match full name "ДАЛЬНЕВОСТОЧНЫЙ АКАДЕМИЧЕСКИЙ СИМФОНИЧЕСКИЙ ОРКЕСТР"
  - All symphony orchestra variations now correctly find ДВАСО concerts in event descriptions
  - Improved search accuracy by using complete orchestra names in synonym mapping
- July 03, 2025. Enhanced temporal query processing with better phrase recognition
  - Fixed calendar system to correctly calculate weekend dates (05.07|06.07) for current week
  - Added all forms of "концерт" to excludeWords to prevent interference with temporal searches
  - Implemented pre-processing to handle compound temporal phrases like "после завтра" → "послезавтра"
  - Added comprehensive exclusion of prepositions and articles (на, в, с, по, от, до, для, после, перед, через)
  - Fixed "концерты на выходные" to correctly find 2 events on weekend dates
  - Enhanced natural language processing for seamless voice and text temporal queries
  - Successfully tested temporal queries: "послезавтра концерт", "симфонический оркестр после завтра"
  - System now handles complex voice recognition with proper compound phrase processing
- July 03, 2025. Created complete local deployment package for USB/flash drive distribution
  - Generated comprehensive installation scripts (install.sh for Linux/macOS, start.bat for Windows)
  - Created detailed deployment documentation (LOCAL-DEPLOYMENT.md, БЫСТРЫЙ-СТАРТ.md, README-LOCAL.md)
  - Prepared .env.example with all necessary configuration variables
  - Included automated dependency installation and systemd service setup
  - Package ready for offline distribution and self-contained deployment on any server
- July 04, 2025. Implemented advanced search filters and optional voice responses
  - Added comprehensive search filters: time of day (morning/day/evening), venue (big/small hall), price range
  - Implemented text-to-speech voice responses through OpenAI API integration
  - Made OpenAI features optional - bot works fully without API key, voice responses are additional enhancement
  - Enhanced search parsing with advanced temporal and spatial understanding
  - System successfully handles queries like "вечерние концерты", "концерты в большом зале", "утренние мероприятия"
  - Voice message recognition continues to work perfectly with improved Russian language processing
- July 04, 2025. Added Google Text-to-Speech support as primary voice response system
  - Integrated Google Cloud Text-to-Speech API with high-quality Russian Wavenet voices
  - System now prefers Google TTS (free 1M chars/month) over OpenAI for voice responses
  - Created comprehensive setup documentation (GOOGLE-TTS-SETUP.md) with authentication guide
  - Implemented automatic fallback: Google TTS → OpenAI → text-only if neither available
  - Voice responses use ru-RU-Wavenet-A female voice with OGG_OPUS format optimized for Telegram
  - System gracefully handles authentication failures and continues text-based operation
- July 04, 2025. Integrated ttsMP3.com as primary free TTS service
  - Added completely free text-to-speech through ttsMP3.com (AWS Polly backend)
  - Implements automatic service priority: ttsMP3 (free) → Google TTS → OpenAI → text-only
  - Uses high-quality "Tatyana" Russian female voice with 3000 character limit per request
  - No registration or API keys required - works immediately out of the box
  - Bot now provides voice responses on every message without any configuration needed
- July 04, 2025. Modernized visual design to match official philharmonic website style
  - Updated Telegram bot with elegant emojis and professional formatting (🎼, 🏛️, 💎, 🎯, 🌟, ↺)
  - Created sophisticated color palette: navy blue, gold accents, cream backgrounds
  - Designed custom CSS with philharmonic brand colors and elegant typography
  - Added Google Fonts integration: Playfair Display for headings, Inter for body text
  - Created custom SVG logo with musical elements and philharmonic branding
  - Updated web interface with glass morphism effects and modern gradients
  - Enhanced chat interface with professional styling matching cultural institution standards
- July 05, 2025. Prepared stable production deployment configuration
  - Created start.js production startup script with environment validation
  - Added comprehensive error handling for polling conflicts and connection issues
  - Implemented conditional bot loading: disabled locally (DISABLE_LOCAL_BOT=true), enabled in production
  - Enhanced retry logic with increased delays (15s for conflicts, 30s for connection errors)
  - Created REPLIT-DEPLOYMENT.md with complete deployment instructions
  - System ready for stable 24/7 operation on Replit with automatic conflict resolution
- July 08, 2025. Activated Telegram bot and verified full functionality
  - Enabled local bot testing by setting DISABLE_LOCAL_BOT=false
  - Confirmed bot @Zakh_007bot is receiving and processing messages correctly
  - Verified all menu buttons, search functionality, and event card delivery
  - Added comprehensive mobile debugging with loading indicators and error handling
  - Enhanced web interface with real-time status updates and console logging
  - Both Telegram bot and web interface are fully operational with 4 events from Google Sheets
- July 08, 2025. Enhanced search with theatrical synonyms for Philharmonic Theatre "Helicon"
  - Added comprehensive theatrical synonyms mapping "спектакль" to "филармонический театр геликон"
  - Expanded synonym database with 20+ theatrical terms: драма, комедия, постановка, премьера, etc.
  - Updated both expandQueryWithSynonyms and findBestCollectiveMatch functions
  - Search now correctly finds theatre events when users query "спектакль", "театр", "геликон"
  - Successfully tested: "спектакль" query now returns 2 theatre events from Helicon Theatre
  - Voice recognition also works with theatrical terms for seamless user experience
- July 09, 2025. Enhanced artist search with comprehensive synonym system for new Google Sheets performers
  - Added 100+ new artist synonyms for all performers from updated Google Sheets (12 events total)
  - Implemented fuzzy search for artist names: Давыдова, Николаева, Русу, Игонина, Шматок, Коростелёва, etc.
  - Added voice recognition error compensation for misheard names and common misspellings
  - Enhanced search supports full names, surnames only, and nickname variations
  - Fixed theatrical search logic to show all available events when searching "геликон", "спектакль", "театр"
  - Successfully tested artist search: "Давыдова" finds 1 event, "Николаева" finds 3 events, "Шматок" finds 1 event
  - System now handles 12 events from Google Sheets with comprehensive artist name coverage
  - Corrected Telegram bot search functionality for "Геликон" to properly find theatre events
  - Fixed synonym system to use specific search terms rather than generic "все события" mapping
  - Added comprehensive typo handling for all artist names with 50+ variations
  - Enhanced voice recognition error compensation for all performer surnames
  - Implemented extensive "Кунцевич" typo support including "Концевич", "Концович" and morphological variants
  - System now recognizes misspellings from voice transcription and manual text input
  - Successfully tested: "Концевич" finds 2 events, "Концович" also works through voice recognition
  - All artist name variations including declensions and voice transcription errors are supported
- July 09, 2025. Implemented priority word processing system for complex queries
  - Added priority handling for "спектакль", "сказка", "театр", "геликон" keywords
  - Implemented month names as priority words (январь, февраль, март, etc.)
  - System now filters results to show only relevant events (theatres for theatre queries)
  - Enhanced refinement suggestions to display only applicable events for priority queries
  - Priority words override general search and show specific event types
  - Month filtering integrated with priority word system for precise temporal searches
  - Queries with "спектакль в сентябре" now show only theatre events from September
  - System handles morphological variations of all priority words (спектакль, спектакли, спектаклей, etc.)
  - Fixed priority word processing to correctly filter theatrical events from all events
  - Improved refinement suggestions to show all available dates without "ещё X дат..."
  - System successfully identifies and displays theatre events: "НОЧЬ ПЕРЕД РОЖДЕСТВОМ" and "ФЛОРЕНТИЙСКИЕ НОЧИ"
  - Priority filtering now works correctly for queries like "спектакль в сентябре"
- July 09, 2025. Added comprehensive artist name recognition with typo handling
  - Added 40+ new artist names from Google Sheets data with common misspellings
  - Enhanced synonym system with voice recognition error compensation
  - Added support for full names and nicknames: "Юлия Давыдова", "Ирина Русу", "Дарья Игонина"
  - Implemented typo variations for all performers: "Шомина"/"Шамина", "Исаченко"/"Исачонко"
  - Added group name synonyms: "Дальний Восток", "Солисты филармонии", "Творческое объединение"
  - Voice recognition now handles mispronunciations and transcription errors
- July 09, 2025. Improved user experience with refinement suggestions
  - Changed threshold from 3 to 1 event for showing refinement suggestions
  - System now asks clarifying questions instead of overwhelming with all events
  - Users get guided selection process for better event discovery
  - Reduced information overload while maintaining full search capability
- July 09, 2025. Implemented cascading clarification system for better user experience
  - Stage 1: Month selection - system asks which month user is interested in
  - Stage 2: Genre selection - after month chosen, system asks for genre preference
  - Stage 3: Event display - shows filtered events based on month and genre
  - Eliminates overwhelming date lists by organizing search into logical steps
  - Each stage shows count of available events to help user make informed choices
  - Natural progression: "Рок" → "Август" → "Джаз" → specific concert cards
  - Applied cascading system to all search results (>1 event) including special categories
  - Fixed overflow issue where Пушкинская карта showed all 62 events without refinement
  - All search types now use same cascading refinement: regular search, Pushkin Card, Children events
- July 09, 2025. Fixed cascading clarification threshold and improved genre search accuracy
  - Changed clarification threshold from >1 to >3 events to reduce unnecessary questions
  - Implemented smart genre-based search with priority for genre field in music queries
  - Added comprehensive musical genre detection: рок, джаз, блюз, классика, кроссовер, фолк, etc.
  - Genre searches now prioritize genre field over title/description for more accurate results  
  - Fixed "рок" search to return only relevant rock music events (1 event) instead of all events containing "рок"
  - Applied improved search logic to all search types while maintaining cascading refinement for >3 results
  - Fixed cascading refinement execution order - now triggers before bot response generation
  - Corrected cascading system to properly show clarification questions instead of event cards
- July 09, 2025. Implemented complete cascading dialog system with context management
  - Added UserContext interface with awaitingRefinement tracking for month and genre selection stages
  - System now properly handles user responses to clarification questions ("Декабрь" → filtered events)
  - Implemented two-stage cascading: Stage 1 (month selection) → Stage 2 (genre selection) → Event display
  - Added context reset on new searches to prevent conflicts with previous clarification states
  - Context management integrated into special buttons (Пушкинская карта, Для детей) for consistent behavior
  - Fixed month parsing to work with Russian date format "27 августа 2025" from Google Sheets
  - System successfully processes cascading refinement from 65 total events to targeted results
- July 09, 2025. Implemented precise genre filtering with exclusion rules for accurate search results
  - Fixed "рок" genre search to exclude literary performances, children's programs, and classical music
  - Added word boundary detection to prevent false matches on "БАРОККО", "ПРОРОК"
  - Implemented exclusion filters for: спектакли, сказки, детские программы, классическая музыка
  - Enhanced search algorithm with exact word matching using comprehensive delimiters
  - Genre search now filters from 16 initial "рок" results to 2 relevant rock concerts
  - System successfully distinguishes between genuine rock events and incidental word occurrences
- July 09, 2025. Completed comprehensive rock genre filtering with white and black lists
  - Implemented strict filtering that applies to both title/description matches and genre field matches
  - Added comprehensive black list: спектакли, сказки, детские программы, неоклассика, барокко, романс, симфония
  - System now correctly excludes "ГЛОРИЯ. НЕОКЛАССИКА" and "МАУГЛИ" from rock search results
  - Rock search refined from 16 to 8 events, showing only authentic rock concerts
  - Cascading refinement works properly with filtered results (October shows 1 rock event)
  - Genre search accuracy significantly improved with dual-layer filtering system
- July 09, 2025. Implemented cascading clarification for month-first queries (месяц → жанр/исполнитель)
  - Added special handling for month-only queries (e.g., "Октябрь")
  - System now shows genres and artists with event counts for better user guidance
  - Enhanced refinement logic to search by genre, artist, or event title
  - Improved user experience with natural progression: month → genre/artist → specific events
  - Added "Глория" exclusions for chamber music searches to prevent incorrect genre classification
- July 09, 2025. Fixed theatrical event filtering to exclude rock music from theater queries
  - Implemented proper genre separation: Филармонический театр "Геликон" shows only classical, literature, and theatrical events
  - Added rock music exclusion for theatrical queries (спектакль, театр, геликон)
  - Corrected synonym system to avoid mixing rock concerts with theatrical performances
  - Enhanced priority word filtering to maintain genre integrity
  - System now correctly distinguishes between musical genres and theatrical productions
- July 09, 2025. Completed cascading clarification system testing and validation
  - Confirmed proper month-based filtering (15 classical events across 5 months)
  - Verified artist search functionality (Кунцевич: 8 events across 4 months)
  - Tested cascading refinement flow: month selection → genre/artist → event display
  - System successfully handles complex queries with contextual memory
  - All search and filtering mechanisms working correctly with 65 events from Google Sheets
- July 09, 2025. Verified accurate artist search functionality with comprehensive data validation
  - Confirmed Веретенников search correctly finds 3 events where he participates as conductor
  - Validated Google Sheets data integrity: all found events genuinely contain participant mentions
  - System properly searches across all event fields (title, description, artist) for participant names
  - Theatrical genre filtering excludes rock music as specified by administration
  - Search accuracy verified: found events match actual participant involvement in concerts
- July 09, 2025. Cleaned up artist suggestions in cascading refinement questions
  - Removed "Хабаровская краевая филармония" from artist suggestions list (it's organization name, not performer)
  - Updated all uniqueArtists filters to exclude organization name from suggested performers
  - System now shows only actual performers/collectives in refinement suggestions
  - Improved user experience by removing confusing organization references from artist lists
- July 09, 2025. Enhanced chamber music search with specialized filtering
  - Added specific filtering for "камерная музыка" queries to show only chamber music events
  - System now requires presence of chamber ensemble keywords: трио, дуэт, квартет, квинтет, секстет, октет, нонет
  - Added detection for "камерные произведения", "камерные сочинения", and "ансамбль камерной музыки" in descriptions
  - Added venue-based filtering for chamber music events held in "фойе 2 этаж" or "фойе"
  - Expanded synonym system with all chamber music terms for better search accuracy
  - Removed "Глория" exclusion for chamber music queries since it's a legitimate chamber music ensemble
  - Chamber music search now correctly finds events with authentic chamber music content
- July 09, 2025. Fixed chamber music filtering to examine only descriptions for ensemble terms
  - Corrected chamber music logic to search only event descriptions (column K) for chamber keywords
  - Excluded "Хабаровская краевая филармония" organization name from performer suggestions
  - System now properly filters out events like "ОХОТНИКИ НА ПРИВИДЕНИЙ" that lack chamber ensembles
  - Fixed query matching to include "camera музыка" with spaces in condition checks
  - Chamber music search now returns only events with genuine chamber compositions mentioned in descriptions
- July 09, 2025. Enhanced chamber music search to find events across all genres with content-based matching
  - Added "мужской квартет" exclusion from chamber music keywords (not instrumental chamber music)
  - Extended chamber music search to find events with any genre that contain chamber keywords in descriptions
  - System now finds "КОНЦЕРТ ПРИ СВЕЧАХ" (фортепианные трио) and "ШОСТАКОВИЧ. ВСЕ КВАРТЕТЫ" (струнные квартеты)
  - Chamber music search now returns 8 events including concerts with жанр "концерт", "классика", "фолк", "рок"
  - Improved accuracy by excluding vocal quartets while including all instrumental chamber ensembles
- July 09, 2025. Fixed chamber music filtering by excluding "дуэт" and "фортепианный дуэт" from chamber music
  - Removed "дуэт" from chamber music keywords list entirely (not considered chamber music)
  - Added "фортепианный дуэт" to excluded phrases (like "мужской квартет")
  - System now correctly excludes "КОНЦЕРТ ДЛЯ ДВУХ ФОРТЕПИАНО С ОРКЕСТРОМ" from chamber music search
  - Chamber music search refined from 8 to 7 events with accurate instrumental chamber ensemble filtering
  - Only genuine chamber music events remain: trio, quartet, quintet, sextet, septet, octet, nonet compositions
- July 09, 2025. Added AI-powered music consultation feature with OpenRouter.ai integration
  - Added "🎵 Задать вопрос о музыке" button to main keyboard layout
  - Integrated OpenRouter.ai service with specialized music context prompting
  - Implemented 3-question limit per user with clear tracking and notifications
  - Added interactive dialogue system for music education and consultation
  - Users can ask questions about classical music, composers, instruments, and musical terms
  - System provides expert-level responses in Russian with academic musical context
  - Graceful fallback when OpenRouter API is unavailable
  - Enhanced user experience with professional music consultation alongside event search functionality
- July 09, 2025. Fixed voice message processing priority for music consultation dialog
  - Added priority handling for active music consultation dialog in voice and video messages
  - Fixed issue where questions like "Сколько детей было у Моцарта?" were redirected to children events
  - Improved voice message context detection to distinguish between music questions and event searches
  - Enhanced keyword filtering to avoid false positives for children events during music consultation
  - Active music dialog now takes precedence over automatic keyword detection in voice messages
- July 09, 2025. Enhanced cascading clarification system with multiple month selection support
  - Added support for multiple month selection through "и", "или", "," conjunctions
  - Implemented parsing of multiple months without conjunctions (e.g., "сентябрь октябрь")
  - Added voice recognition error handling for common month name mistakes ("синтябрь" → "сентябрь")
  - Enhanced user experience with proper grammatical forms in response messages
  - Fixed cascading dialog to properly handle user responses instead of treating them as new searches
  - System now correctly processes "Сентябрь и октябрь" as response to month selection prompt
- July 09, 2025. Fixed voice message processing in cascading clarification dialogs
  - Added priority handling for cascading dialogs in voice message processing
  - Fixed issue where voice responses to month selection were treated as new searches
  - Implemented proper context preservation for voice messages in cascading refinement system
  - Voice messages now correctly pass through cascading dialog flow before other processing
  - Successfully tested: voice message "Сентябрь октябрь" properly filtered 4 events from children category
- July 09, 2025. Implemented comprehensive statistics tracking system for all bot interactions
  - Added complete PostgreSQL database schema with bot_stats table for usage analytics
  - Integrated statistics collection into all bot functions: text messages, voice messages, video notes, button clicks
  - Implemented real-time data collection for user interactions, query types, response metrics, and timestamps
  - Added statistical tracking for event searches, special category buttons, contact interactions, and system restarts
  - Created administrator API endpoints at /api/stats and /api/stats/admin for viewing comprehensive usage statistics
  - Statistics system now tracks user demographics, message types, search patterns, and bot performance metrics
  - Fully operational analytics infrastructure providing insights into bot usage patterns and user behavior
- July 09, 2025. Fixed cascading clarification system to preserve original query context
  - Corrected month selection logic to re-execute original query with month filter instead of using cached events
  - Fixed issue where "Глория" + "Август" search showed all August events instead of only Gloria events in August
  - Improved genre selection stage to properly filter from month-filtered results of original query
  - Enhanced cascading refinement to maintain search context throughout multi-stage dialog
  - System now correctly processes: "Глория" → "Август" → shows only Gloria events in August
  - Added comprehensive logging for debugging cascading refinement stages
  - Fixed logical flow to ensure original query parameters are preserved through all refinement stages
  - Fixed special category handling: "Детские мероприятия" → "Август" now correctly fetches from children events sheet
  - Resolved issue where cascading refinement for special categories accessed wrong data sources
- July 09, 2025. Optimized keyboard layout for better user experience
  - Combined "🎵 Задать вопрос о музыке" and "↺ Главное меню" buttons into single row
  - Reduced total keyboard rows from 5 to 4 for more compact interface
  - Maintained all functionality while improving visual organization
- July 09, 2025. Enhanced cascading dialog system and month parsing
  - Fixed cascading dialog logic to prevent duplicate searches during active dialogs
  - Added comprehensive month declension support (сентябрь/сентября/сентябре)
  - Improved voice recognition error handling for artist names and months
  - Enhanced complex query processing with proper priority handling
  - System now correctly handles voice responses in cascading refinement dialogs
- July 09, 2025. Fixed polling conflicts and system stability issues
  - Resolved polling conflicts (409 errors) that occur during system restarts with forced cleanup of previous sessions
  - Fixed keyword duplication issues in search logic by implementing unique keyword filtering
  - Enhanced cascading dialog handling for voice messages with proper context preservation
  - Improved voice message processing in cascading dialogs with better text cleaning and refinement logic
  - Increased retry delays (30s for conflicts, 45s for network errors) and implemented robust error handling for laptop sleep mode
  - Added comprehensive logging for debugging polling conflicts and connection issues
  - System now handles network reconnection after long disconnections (laptop sleep) with automatic retry mechanism
  - Fixed duplicate keyword generation in search queries ("ноябрь", "ноябрь" → "ноябрь")
  - Enhanced voice message transcription cleanup with punctuation removal for better search matching
- July 09, 2025. Fixed cascading dialog event compilation for dual condition handling
  - Corrected event compilation logic to properly handle intersection of two conditions (e.g., "children events" AND "September")
  - Fixed special category button handling in cascading dialogs ("🌟 Для детей", "🎯 Пушкинская карта")
  - Implemented proper event filtering for complex queries combining category and temporal criteria
  - Enhanced cascading dialog to correctly fetch and filter events from appropriate data sources
  - System now properly compiles events matching both conditions instead of showing unfiltered results
  - Fixed logic where "Сентябрь" → "🌟 Для детей" now correctly shows children events from September only
  - Improved handling of month-specific filtering within specialized event categories
- July 09, 2025. Implemented comprehensive complex query processing for multi-condition searches
  - Added intelligent detection of complex queries combining collective/ensemble names with additional conditions
  - Implemented proper handling of "коллектив + детские мероприятия" queries (e.g., "Симфонический для детей")
  - Added support for "коллектив + Пушкинская карта" combinations (e.g., "ДВАСО пушкинская карта")
  - Enhanced month-based filtering for complex queries (e.g., "Глория в декабре")
  - System now correctly processes intersection logic: finds events from specialized categories that match collective criteria
  - Complex queries bypass standard search flow and use specialized intersection filtering
  - Added comprehensive keyword detection for children events, Pushkin card events, and collective names
  - Improved user experience by providing accurate results for natural language multi-condition queries
- July 09, 2025. Extended complex query support to all philharmonic collectives and performers
  - Enhanced collective recognition system to support all major ensembles: ДВАСО, ОРНИ, Хоровая капелла, Геликон, Глория
  - Added comprehensive synonym mapping for all collective types with morphological variations
  - Implemented checkCollectiveSynonyms() method for intelligent collective matching across event categories
  - Added support for individual artist names and chamber ensembles in complex queries
  - Extended intersection logic to work with any collective + category combination (e.g., "ОРНИ для детей", "Хор пушкинская карта")
  - Added specialized handling for soloists, chamber groups, and individual performer queries
  - System now processes natural language queries for all philharmonic performers and ensembles
  - Enhanced search accuracy with grouped synonym detection for symphony, folk, choir, theater, and chamber music categories
- July 09, 2025. Fixed Russian folk orchestra recognition in complex queries
  - Removed conflicting synonym mapping 'русс': 'русу' that incorrectly converted "Русского оркестра" to performer name
  - Added proper synonym mapping for Russian folk orchestra: 'русского оркестра' → 'русский оркестр'
  - Enhanced expandQueryWithSynonyms() with comprehensive ORNI (Russian folk orchestra) synonym support
  - Added morphological variations: 'русском оркестре', 'народный оркестр', 'народники', 'фольклор'
  - Fixed complex query processing for voice messages about Russian folk orchestra events
  - System now correctly processes queries like "Детский концерт Русского оркестра" as collective + children intersection
  - Resolved issue where voice recognition converted folk orchestra references to individual performer names
```

## User Preferences

```
Preferred communication style: Simple, everyday language.
```