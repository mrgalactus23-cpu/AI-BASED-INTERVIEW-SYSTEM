# ADROIT SOLUTIONS INTERVIEWS

## Project Overview

An AI-powered interview platform with advanced face recognition, gaze tracking, and intelligent scoring for streamlined hiring processes.

## Features

- **AI-Powered Interviews**: Automated interview process with intelligent question generation
- **Face Recognition**: Real-time face detection and monitoring during interviews
- **Gaze Tracking**: Advanced eye tracking to monitor candidate attention
- **Speech Recognition**: Automatic transcription of candidate responses
- **Video Recording**: Complete interview session recording and playback
- **Intelligent Scoring**: AI-based evaluation and feedback system
- **Role-Based Questions**: Customized questions for different job roles
- **Dashboard Analytics**: Comprehensive candidate performance analytics

## Technology Stack

- **Frontend**: React 18 + TypeScript + Vite
- **Backend**: Node.js + Express + Prisma ORM
- **Database**: MySQL
- **Authentication**: JWT-based authentication
- **UI Framework**: shadcn/ui + Tailwind CSS
- **Real-time Features**: WebRTC for video/audio capture

## Getting Started

### Prerequisites

- Node.js 18+ and npm
- MySQL database server

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd gaze-recruit-main
   ```

2. **Install backend dependencies**
   ```bash
   cd backend
   npm install
   ```

3. **Install frontend dependencies**
   ```bash
   cd ../frontend
   npm install
   ```

4. **Configure database**
   - Update `backend/.env` with your MySQL credentials
   - Run database migrations:
   ```bash
   cd backend
   npx prisma db push
   npm run seed
   ```

5. **Start the application**
   ```bash
   # Start backend (from backend directory)
   npm run dev

   # Start frontend (from frontend directory)
   npm run dev
   ```

6. **Access the application**
   - Frontend: http://localhost:8080
   - Backend API: http://localhost:3003

## Project Structure

```
gaze-recruit-main/
├── backend/
│   ├── src/
│   │   ├── routes/          # API routes
│   │   ├── middleware/      # Authentication middleware
│   │   └── index.js         # Server entry point
│   ├── prisma/
│   │   └── schema.prisma    # Database schema
│   └── scripts/
│       └── seed.js          # Database seeding
└── frontend/
    ├── src/
    │   ├── components/      # React components
    │   ├── pages/          # Page components
    │   ├── hooks/          # Custom React hooks
    │   └── api/            # API client functions
    └── public/             # Static assets
```

## Available Job Roles

- Software Developer
- Data Analyst
- Designer
- Product Manager
- Marketing Specialist
- Sales Representative

## Development

The application supports hot-reload for both frontend and backend development. Make changes to the code and see them reflected immediately.

## License

This project is proprietary software developed by Adroit Solutions.
