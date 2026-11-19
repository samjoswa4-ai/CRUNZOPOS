# CRUNZO Business Management Web App

A clean, modular business management web application built for restaurant and food shop operations.

## Technology Stack
- **Frontend:** React.js (Vite), React Router, Tailwind CSS, Axios
- **Backend:** Python Django, Django REST Framework (DRF), JWT Authentication
- **Database:** PostgreSQL
- **External Integration:** Google Sheets API & Google Drive API (Scheduled for Phase 5)

## Architecture Overview
```
CRUNZO-Business-App/
├── backend/                  # Django REST API
│   ├── crunzo_core/          # Django settings & base routing
│   ├── apps/                 # Modular Django apps (authentication, business, integrations)
│   ├── requirements.txt      # Python dependencies
│   ├── .env.example          # Environment variables template
│   └── manage.py
├── frontend/                 # React.js SPA (Vite)
│   ├── src/
│   │   ├── components/       # Reusable UI components
│   │   ├── layouts/          # Layout wrappers
│   │   ├── pages/            # Application views (POS, Orders, Expenses, Reports)
│   │   ├── services/         # Axios API client & endpoints
│   │   └── context/          # Auth & state management
│   ├── package.json
│   └── vite.config.js
├── .gitignore
└── README.md
```

## Phase 1 Setup Status
- [x] Git repository initialized
- [x] Environment inspection completed
- [ ] Backend setup (Python venv, Django, DRF, CORS, PostgreSQL connection)
- [ ] Frontend setup (React + Vite, Tailwind CSS, React Router, Axios)
- [ ] Frontend-Backend connectivity test
