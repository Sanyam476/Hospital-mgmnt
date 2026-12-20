# MediCore HMS — Hospital Management System

A full-stack Hospital Management System built with the MERN stack (MongoDB, Express, React, Node.js), built as a university final year project.

## Features

- **8 role-based dashboards**: Admin, Doctor, Nurse, Receptionist, Pharmacist, Lab Technician, Accountant, Patient
- JWT authentication with role-based access control (RBAC)
- Appointment scheduling engine with automatic slot generation & double-booking prevention
- Electronic Health Records (EHR) — visit notes, diagnoses, treatment plans
- E-prescriptions with pharmacy inventory deduction on dispense
- Pharmacy inventory management with low-stock alerts
- Lab test request → sample collection → results workflow
- Ward & bed management with patient admission/discharge
- Billing & invoicing with itemized charges and payment tracking
- Admin analytics dashboard with live charts (appointment trends, revenue, occupancy)

## Tech Stack

- **Backend**: Node.js, Express, MongoDB (Mongoose), JWT, bcrypt
- **Frontend**: React (Vite), Tailwind CSS v4, React Router, Recharts, Axios, Lucide icons

## Project Structure

```
hms-project/
├── backend/
│   ├── config/       # DB connection
│   ├── controllers/  # Route handler logic
│   ├── middleware/   # Auth & error handling
│   ├── models/       # Mongoose schemas
│   ├── routes/       # Express routers
│   ├── utils/        # Constants, JWT helper, seed script
│   └── server.js
└── frontend/
    └── src/
        ├── api/            # Axios instance + API service functions
        ├── components/     # UI, layout, and common components
        ├── context/        # Auth & page title context
        ├── pages/          # Pages grouped by role
        └── routes/         # Protected route wrapper
```

## Setup Instructions

### Prerequisites
- Node.js 18+
- MongoDB running locally (or a MongoDB Atlas connection string)

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env
# Edit .env — set MONGO_URI and JWT_SECRET at minimum
npm run seed     # populates demo data & accounts for all 8 roles
npm run dev      # starts on http://localhost:5000
```

`npm run seed` clears existing collections before repopulating them; do not run it against a database containing data you want to keep. To add only missing demo accounts to Atlas without clearing or overwriting records, set `MONGO_URI` to the exact Atlas database used by Render, then run `npm run seed:demo-accounts` from the `backend` directory. This safe command refuses non-Atlas hosts and reports the database name it connected to.

### 2. Frontend

```bash
cd frontend
npm install
npm run dev      # starts on http://localhost:5173
```

The frontend dev server proxies `/api` requests to `http://localhost:5000`, so both must be running together.

## Deployment (Vercel + MongoDB Atlas)

The Vercel deployment serves the frontend. The Express API must also run on a Node.js host (for example, Render); setting only Vercel up does not start `backend/server.js`.

### 1. Configure MongoDB Atlas

1. Create an Atlas database user with read/write access to the application database.
2. In Atlas Network Access, allow connections from your backend host. Use that host's outbound IP ranges when available; avoid leaving `0.0.0.0/0` enabled in production.
3. Copy the Atlas connection string and replace its username, password, and database name. Keep it private.

### 2. Deploy the backend

For a Render Web Service, select this repository and set:

- Root Directory: `backend`
- Build Command: `npm install`
- Start Command: `npm start`
- Health Check Path: `/api/health`

Set these environment variables in the backend host's dashboard (do not commit them):

- `NODE_ENV=production`
- `MONGO_URI=<private Atlas connection string>`
- `JWT_SECRET=<long, random, private value>`
- `JWT_EXPIRE=7d`
- `CLIENT_URL=<Vercel deployment origin, e.g. https://your-app.vercel.app>`

The API waits for MongoDB before listening, and `/api/health` returns an error status if MongoDB is disconnected.

### 3. Deploy the frontend to Vercel

Set the Vercel project Root Directory to `frontend`. Use `npm run build` as the build command and `dist` as the output directory. Add this environment variable in Vercel Project Settings → Environment Variables:

- `VITE_API_URL=<deployed backend origin>/api` (for example, `https://your-api.onrender.com/api`)

Apply it to the environments you use, then redeploy so Vite includes the value in the frontend build. The project includes `frontend/vercel.json` to route frontend paths back to the React app.

Check `https://your-api-host/api/health` before testing the Vercel app. It should report that both the API and database are running. Never put MongoDB credentials or `JWT_SECRET` in Vercel frontend variables; variables beginning with `VITE_` are public in the browser bundle.

### Demo Login Credentials (after running `npm run seed`)

| Role | Email | Password |
|---|---|---|
| Admin | admin@hms.com | Admin@123 |
| Doctor | doctor@hms.com | Doctor@123 |
| Nurse | nurse@hms.com | Nurse@123 |
| Receptionist | reception@hms.com | Reception@123 |
| Pharmacist | pharmacist@hms.com | Pharma@123 |
| Lab Technician | labtech@hms.com | LabTech@123 |
| Accountant | accountant@hms.com | Account@123 |
| Patient | patient@hms.com | Patient@123 |

## Suggested Demo Flow for Defense

1. Login as **Receptionist** → register a new patient → book an appointment with the seeded doctor
2. Login as **Doctor** → view today's schedule → record a visit (diagnosis) → write a prescription → request a lab test
3. Login as **Pharmacist** → dispense the prescription (watch inventory deduct)
4. Login as **Lab Technician** → collect sample → enter results
5. Login as **Nurse** → admit the patient to a ward bed
6. Login as **Accountant** → create an invoice for the visit → record payment
7. Login as **Admin** → view the live dashboard reflecting all of the above
8. Login as **Patient** → view appointment, prescription, lab report, and invoice — all from the patient's own portal

## Notes for Your Report

- Password hashing: bcrypt with salt rounds
- Auth: stateless JWT (7-day expiry, configurable)
- Data integrity: Mongoose schema validation + slot-conflict checking at the appointment-booking layer
- Inventory consistency: prescription dispensing atomically deducts stock, with an insufficient-stock guard
