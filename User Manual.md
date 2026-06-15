# Dissertation Project Installation Manual

This repository contains the source code for the dissertation project. The application consists of a React frontend and a Python (Flask) backend using a PostgreSQL database.

## Prerequisites

Before running the project, ensure you have the following installed on your system:
* Node.js and npm
* Python 3
* PostgreSQL

## Database Setup

This application requires a local PostgreSQL server to be running.

1. Ensure your PostgreSQL server is active.
2. Create a local database named `postgres`.
3. The application is configured to connect using the default username `postgres` and the password `Juicewrldpsyng3`. 
4. If your local PostgreSQL password is different, you will need to set an environment variable named `DB_PASS` to match your local database password before running the backend.

## Installation and Setup

You will need to open two separate terminal windows: one for the backend server and one for the frontend server.

### 1. Backend Setup (Terminal 1)

Navigate to the backend folder from the root of the project:

```bash
cd backend
```

Create a fresh Python virtual environment:

```bash
python -m venv venv
```

Activate the virtual environment depending on your operating system and terminal:
* On Windows (Git Bash): `source venv/Scripts/activate`
* On Windows (Command Prompt): `venv\Scripts\activate`
* On Mac/Linux: `source venv/bin/activate`

Install the required Python packages:

```bash
pip install -r requirements.txt
```

Run the database migrations to generate the required tables:

```bash
alembic upgrade head
```

Start the backend server:

```bash
python app.py
```

The backend server should now be running. Leave this terminal open.

### 2. Frontend Setup (Terminal 2)

Open a new terminal window and navigate to the frontend folder from the root of the project:

```bash
cd frontend
```

Install the required Node modules:

```bash
npm install
```

Start the frontend development server:

```bash
npm start
```

## Running the Application

Once both servers are running, the application should automatically open in your default web browser at `http://localhost:3000`. If it does not, manually navigate to that URL to view and test the application.