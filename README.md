# Habitly - Personal Health and Routine Analysis System

A full-stack web application for tracking daily routines, analyzing personal health metrics, and achieving fitness goals.

## Features

### Core Functionality
- **User Authentication**: Secure session-based authentication with bcrypt password hashing, rate limiting, and OAuth support (Google/Apple)
- **Profile Management**: Complete user profile with automatic BMI calculation, fitness goals (Lean Cut/Bulk/Maintain), and activity levels
- **Profile Completion Tracking**: Dynamic progress bar showing profile setup completion percentage (calculated from 8 key fields)
- **Daily Meal Tracking**: Log meals with detailed macro breakdown (calories, protein, carbs, fats, fiber) organized by meal type
- **Workout Logging**: Track workouts with categories (Cardio/Strength/Yoga/HIIT/Sports), intensity levels, duration, location, and calories burned
- **Body Measurements**: Monitor progress with chest, waist, hips, weight, and body fat tracking with change indicators (↑/↓)
- **Progress Indicators**: Visual change indicators showing improvements or regressions compared to previous measurements
- **Weekly Reports**: Comprehensive analytics aggregating data from all tracking modules with intelligent insights
- **Smart Insights**: AI-powered recommendations based on performance, goal progress, and behavior patterns
- **Goal Tracking**: Set and monitor fitness goals with visual progress bars and percentage completion
- **Water Tracking**: Daily water intake monitoring with progress visualization
- **Streak Tracking**: Consecutive active day calculation to maintain consistency
- **Behavior Pattern Detection**: Identifies patterns like weekend protein drops, Monday workout skips, and hydration trends

### Technical Features
- **REST API Architecture**: Clean, RESTful API endpoints for all CRUD operations with proper HTTP methods
- **JSON File Storage**: Persistent data storage with user-specific data isolation (MongoDB-ready architecture)
- **Dynamic Calculations**: Real-time BMI, macro targets, averages, streaks, and progress percentages calculated on-demand
- **Data Aggregation**: Cross-module data flow for comprehensive analytics (meals + workouts + progress = dashboard intelligence)
- **Responsive Design**: Mobile-friendly interface with modern glassmorphism UI and water-like animations
- **Error Handling**: Graceful error messages, fallback states, and loading indicators
- **Session Management**: Secure cookie-based sessions with 7-day TTL and automatic expiration
- **Rate Limiting**: Login attempt protection (10 attempts per 10 minutes)
- **Macro Calculator Engine**: Automatic calorie and protein target calculation based on Harris-Benedict equation
- **Weekly Analyzer Engine**: Comprehensive weekly performance analysis with trend detection
- **Daily Analyzer Engine**: Real-time daily intake analysis with goal comparison
- **Status Checker Engine**: Health status evaluation based on weekly patterns
- **AI Chatbot Integration**: Google Gemini AI integration for personalized health coaching and guidance

## Architecture

### Tech Stack
- **Frontend**: Vanilla JavaScript, HTML5, CSS3
- **Backend**: Node.js, Express.js
- **Database**: MongoDB / JSON file storage
- **Authentication**: Session-based auth with cookies

### Data Flow
```
User Action → Frontend (app-clean.js)
    ↓
REST API Call (fetch with credentials)
    ↓
Express Routes (server.js)
    ↓
Authentication Middleware (session validation)
    ↓
Business Logic (Macro Calculator, Analyzers)
    ↓
JSON File Storage (data/habits.json, data/auth.json)
    ↓
Response with Calculated Data
    ↓
Dynamic UI Update (no page refresh)
```

### Key Technical Highlights
- **No Hardcoded Data**: All dashboard metrics are calculated dynamically from user data
- **Profile-Driven Targets**: Calorie and protein targets auto-calculated from profile (age, weight, height, gender, activity level)
- **Real-Time Aggregation**: Dashboard fetches data from multiple endpoints and aggregates on-the-fly
- **Cross-Module Intelligence**: Weekly reports combine meals, workouts, and progress data for comprehensive insights
- **Automatic Macro Calculation**: Harris-Benedict equation + activity multiplier + goal adjustment
- **Smart Suggestions**: Context-aware recommendations based on current intake vs targets
- **Behavior Pattern Detection**: Analyzes 5+ days of data to identify weekend/weekday patterns

### API Endpoints

**Authentication**
- `POST /api/auth/signup` - Create new account with password hashing
- `POST /api/auth/signin` - Login with rate limiting
- `POST /api/auth/oauth` - OAuth login (Google/Apple)
- `GET /api/auth/me` - Get current user session
- `POST /api/auth/logout` - Destroy session and clear cookie

**Profile**
- `GET /api/profile` - Fetch user profile
- `POST /api/profile` - Update profile (auto-calculates macros if complete)

**Meals**
- `GET /api/meals?date=YYYY-MM-DD` - Fetch meals (optionally filtered by date)
- `POST /api/meals` - Add new meal
- `PUT /api/meals/:id` - Update meal
- `DELETE /api/meals/:id` - Delete meal
- `GET /api/meals/favorites` - Get favorite foods
- `POST /api/meals/favorites` - Add favorite food
- `GET /api/meals/reusable` - Get frequently logged meals

**Workouts**
- `GET /api/workouts` - Fetch all workouts
- `POST /api/workouts` - Add new workout
- `PUT /api/workouts/:id` - Update workout
- `DELETE /api/workouts/:id` - Delete workout

**Progress**
- `GET /api/progress` - Fetch body measurements
- `POST /api/progress` - Add new measurement

**Water & Sleep**
- `POST /api/water` - Log water intake
- `GET /api/water` - Fetch water logs
- `POST /api/sleep` - Log sleep data

**Analytics**
- `GET /api/dashboard` - Aggregated dashboard data (calories, protein, water, workouts, BMI)
- `GET /api/dashboard-intelligence` - Advanced intelligence (behavior patterns, streaks, smart suggestions)
- `GET /api/weekly-report` - Weekly performance analysis
- `GET /api/status-check` - Health status evaluation

**AI Chatbot**
- `POST /api/chatbot` - Send message to AI coach (Google Gemini integration)

## Quick Start

1. Install dependencies:
   ```bash
   npm install
   ```

2. Start the server:
   ```bash
   npm start
   ```

3. Open your browser to `http://localhost:3000`

## Usage

### 1. Profile Setup
- Create account and login
- Complete profile with age, height, weight
- Set fitness goal (Lean Cut / Bulk / Maintain)
- Define daily calorie and protein targets
- Set weekly workout goal

### 2. Daily Tracking
- **Meals**: Log breakfast, lunch, dinner, snacks with macros
- **Workouts**: Record exercises with type, duration, intensity
- **Water**: Track daily water intake
- **Measurements**: Update body metrics weekly

### 3. Analytics & Reports
- **Dashboard**: Real-time overview with performance score
- **Progress**: Track body measurement changes over time
- **Reports**: Weekly summary with insights and recommendations

## Key Metrics

### Dashboard
- Today's Performance Score (0-100%)
- Daily calorie and protein tracking
- Workout status and count
- Water intake progress
- Weekly averages and trends

### Reports
- Average daily calories and protein
- Total workout minutes and calories burned
- Most frequent workout type
- Weight change tracking
- Weekly goal completion rate
- Personalized insights based on performance

### Progress
- Body measurements with change indicators
- Goal progress visualization
- BMI calculation and tracking
- Weight trend analysis

## Data Storage

All user data is stored securely with:
- User-specific data isolation
- Session-based authentication
- Persistent storage in MongoDB/JSON
- No data shared between users

## Development Notes

### Smart Features
- **Dynamic Calculations**: All metrics calculated in real-time from raw data (no caching, always fresh)
- **Cross-Module Integration**: Dashboard aggregates data from meals, workouts, and progress in single API call
- **Intelligent Insights**: Context-aware recommendations based on user performance and behavior patterns
- **Streak Tracking**: Consecutive active day calculation (meals, workouts, or water logged)
- **Profile Completion**: Automatic calculation based on 8 key fields (age, height, weight, goal, activity, calorie target, protein target, workout goal)
- **Automatic Macro Calculation**: When profile is complete, system auto-calculates calorie and protein targets using Harris-Benedict equation
- **Behavior Pattern Detection**: Analyzes 5+ days of data to identify weekend protein drops, Monday workout skips, and hydration patterns
- **Smart Meal Suggestions**: Dynamic color-coded suggestions (green/yellow/red) based on protein and calorie intake
- **Goal Progress Tracking**: Calculates progress percentage based on start weight, current weight, and target weight
- **Weekly Alignment Score**: Combines protein score, calorie score, and workout score for overall weekly performance

### Architecture Decisions
- **Session-Based Auth**: More secure than JWT for web apps, with HttpOnly cookies
- **JSON File Storage**: Simple, portable, and easy to migrate to MongoDB later
- **Separate Engine Modules**: MacroCalculator, DailyAnalyzer, WeeklyAnalyzer, StatusChecker for clean separation of concerns
- **No Frontend Framework**: Vanilla JavaScript for simplicity and learning
- **Glassmorphism UI**: Modern, premium design with water-like animations for visual appeal
- **API-First Design**: Frontend is completely decoupled from backend, communicates only via REST APIs

### Code Structure
- `public/index.html` - Landing page with hero section and features
- `public/index-app.html` - Main application with dashboard, meals, workouts, progress, reports sections
- `public/app-clean.js` - Frontend logic, API calls, dynamic UI updates (1000+ lines)
- `public/app-clean.css` - Glassmorphism styling, water animations, responsive design (2000+ lines)
- `src/server.js` - Backend API, authentication, business logic, AI integration (1500+ lines)
- `src/engines/macroCalculator.js` - Automatic macro calculation engine
- `src/engines/dailyAnalyzer.js` - Daily intake analysis engine
- `src/engines/weeklyAnalyzer.js` - Weekly performance analysis engine
- `src/engines/statusChecker.js` - Health status evaluation engine
- `data/habits.json` - User data storage (meals, workouts, progress, profile)
- `data/auth.json` - Authentication data (users, sessions)

### Testing Checklist

✅ **Data Flow Verification**
1. Dashboard calories are fetched from `/api/dashboard` (not hardcoded)
2. Protein target comes from profile (auto-calculated or manually set)
3. Weekly workout goal is dynamic from profile
4. All metrics update when profile changes

✅ **Profile Update Impact**
1. Change calorie target in profile → Dashboard updates immediately
2. Change protein target → Meal suggestions update
3. Change workout goal → Weekly progress bar updates
4. Complete profile → Automatic macro calculation triggers

✅ **Error Handling**
1. API failures show "Unable to fetch data" messages
2. Empty states show helpful prompts
3. Loading states prevent duplicate requests
4. Invalid inputs are validated before submission

✅ **Cross-Module Integration**
1. Adding meal → Dashboard calories update
2. Adding workout → Weekly report updates
3. Adding progress → Goal progress updates
4. All changes reflect across all sections without page refresh

## n8n AI Chatbot Integration (Community Edition)

Habitly now supports chatbot responses via an `n8n` webhook through backend route `POST /api/chatbot`.
It also supports direct Google Gemini responses via backend (preferred when `GOOGLE_GEMINI_API_KEY` is set).
The provided workflow includes:

- Per-user short memory (last 20 turns) stored in n8n workflow static data
- Intent/route hinting (`nutrition`, `workouts`, `hydration`, `progress`, `recovery`, `general`)
- Strict JSON response schema (`route`, `reply`, `suggestions`, `actions`)

### 1) Import workflow into n8n

- Open n8n UI (Community).
- Import file: `n8n/habitly-chatbot-workflow.json`
- Activate workflow after configuration.

### 2) Configure OpenAI key in n8n

Set environment variable for n8n process:

```
OPENAI_API_KEY=your_openai_api_key
```

If you run n8n from PowerShell:

```powershell
$env:OPENAI_API_KEY="your_openai_api_key"
npx n8n
```

### 3) Configure Habitly server to call n8n

Habitly server reads:

- `N8N_CHATBOT_WEBHOOK_URL` (default: `http://localhost:5678/webhook/habitly-chatbot`)
- `N8N_CHATBOT_TIMEOUT_MS` (default: `20000`)
- `N8N_CHATBOT_HEADER_NAME` (optional)
- `N8N_CHATBOT_HEADER_VALUE` (optional)

### 3b) Configure Habitly server to use Google Gemini (direct)

Habitly server reads:

- `GOOGLE_GEMINI_API_KEY` (required for Gemini)
- `GOOGLE_GEMINI_MODEL` (optional, default: `gemini-1.5-flash`)
- `GEMINI_TIMEOUT_MS` (optional, default: `15000`)

PowerShell example:

```powershell
$env:GOOGLE_GEMINI_API_KEY="your_gemini_api_key"
$env:GOOGLE_GEMINI_MODEL="gemini-1.5-flash"
npm start
```

When Gemini key is present, `/api/chatbot` uses Gemini first and falls back to n8n if Gemini request fails.

PowerShell example:

```powershell
$env:N8N_CHATBOT_WEBHOOK_URL="http://localhost:5678/webhook/habitly-chatbot"
npm start
```

### 4) Test

- Sign in to Habitly.
- Open `AI Intelligence` section.
- Send a message in chatbot.
- Response should come from n8n webhook.

If n8n is offline/unreachable, frontend falls back to local AI response logic.

### Notes

- Memory is stored in n8n workflow static data, so it persists while workflow data persists.
- To reset memory, clear workflow static data in n8n (or duplicate/re-import workflow).

## Note

This application is for educational and self-analysis purposes only. It does not provide medical advice or treatment recommendations.
