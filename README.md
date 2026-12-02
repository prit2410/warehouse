# ASRS Warehouse Control System

Full-stack Automated Storage and Retrieval System built with Django REST Framework and React + TypeScript + Vite.

## Runtimes
- Python 3.11+
- Node.js 20+

## Backend
```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

export EVAL_ADMIN_USERNAME=demo_admin
export EVAL_ADMIN_PASSWORD=ChangeMeAdmin123!
export EVAL_AUDITOR_USERNAME=demo_auditor
export EVAL_AUDITOR_PASSWORD=ChangeMeAuditor123!
export EVAL_TECHNICIAN_USERNAME=demo_technician
export EVAL_TECHNICIAN_PASSWORD=ChangeMeTech123!

python manage.py migrate --noinput
python manage.py seed_demo
python manage.py runserver 127.0.0.1:8000 --noreload
```

## Frontend
```bash
cd frontend
npm install
VITE_API_BASE_URL=http://127.0.0.1:8000 npm start
```

## Playwright
With the backend and frontend running:
```bash
cd frontend
npx playwright install chromium
API_BASE_URL=http://127.0.0.1:8000 UI_BASE_URL=http://127.0.0.1:5173 npm test
```

## Demo Users
- Admin: `demo_admin`
- Auditor: `demo_auditor`
- Technician: `demo_technician`