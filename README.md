# TVTime Local Backend

A beautiful, self-hosted frontend and backend alternative to TVTime. Built with FastAPI, PostgreSQL, and Next.js, this app is designed to import, query, and manage your GDPR exports and regular list exports directly from your local machine.

---

## Table of Contents
1. [About](#about)
2. [Features](#features)
3. [Tech Stack](#tech-stack)
4. [Architecture](#architecture)
5. [Project Structure](#project-structure)
6. [Getting Started](#getting-started)
7. [Configuration](#configuration)
8. [Security](#security)
9. [How to Contribute?](#how-to-contribute)
10. [What's Next?](#whats-next)
11. [License](#license)
12. [Acknowledgements](#acknowledgements)
13. [Author](#author)

---

## About
TVTime Local Backend is a personal, self-hosted media tracker designed for users who want to take full control of their TVTime data. Instead of relying on a third-party cloud service, you can export your data (GDPR/Lists), hydrate a local PostgreSQL database, enrich it using the TMDB API, and manage your movie and TV show watch history through a sleek, custom-built React frontend.

---

## Features
- **Data Import**: Seamlessly import your historical TVTime GDPR exports and list backups.
- **TMDB Enrichment**: Automatically sync metadata, posters, genres, and runtimes via the TMDB API.
- **Full Library Management**: Search, filter, and sort your massive media libraries instantly.
- **Granular Watch Logs**: Track individual episode watches, entire seasons, and movie rewatches.
- **Virtual Scrolling**: Snappy, infinite-scroll frontend built to handle thousands of media cards without lagging.
- **Responsive Dashboard**: Get a high-level statistical overview of your total watch history.

---

## Tech Stack
- **Frontend**: React, Next.js, TypeScript, vanilla CSS
- **Backend**: FastAPI, Python, SQLAlchemy, Alembic (Migrations)
- **Database**: PostgreSQL (Dockerized)
- **External API**: The Movie Database (TMDB) API

---

## Architecture
The application is strictly decoupled:
- The **FastAPI Backend** serves as a REST API and handles data ingestion, background task queuing for TMDB syncs, and database operations.
- The **Next.js Frontend** is a pure presentational client that consumes the REST API and handles complex client-side state like virtualized grid rendering and optimistic UI updates.
- **PostgreSQL** runs independently in a Docker container to store persistent state, with schema evolution managed by Alembic.

---

## Project Structure
```text
TVTime/
├── app/               # FastAPI backend (routers, schemas, services, db)
├── alembic/           # Database migration scripts
├── export/            # Directory for TVTime List exports (.csv)
├── gdpr/              # Directory for TVTime GDPR exports (.csv)
├── frontend/          # Next.js React frontend
├── scripts/           # Standalone data import scripts
├── docs/              # Project documentation and design specs
├── docker-compose.yml # PostgreSQL docker container definition
└── requirements.txt   # Backend Python dependencies
```

---

## Getting Started

### Prerequisites
1. **Docker Desktop** installed and running.
2. **Python 3.12+** installed.
3. **Node.js** and **npm** installed.
4. Your TVTime GDPR exports placed in `gdpr/` and/or regular list exports in `export/`.

### 1. Database Setup
Start the PostgreSQL database:
```bash
docker compose up -d
```

### 2. Backend Setup
Create a virtual environment and install dependencies:
```powershell
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
```
Apply migrations to build the schema:
```powershell
alembic upgrade head
```

### 3. Data Ingestion
Import your CSV data, then optionally run the TMDB background sync to download posters and metadata:
```powershell
python -m scripts.import_data
python -m app.services.tmdb_sync
```

### 4. Run the Apps
Start the FastAPI server:
```powershell
.\venv\Scripts\Activate.ps1
uvicorn app.main:app --reload
```
Open a new terminal and start the Next.js frontend:
```powershell
cd frontend
npm install
npm run dev
```
Visit `http://localhost:3000` to access the application.

---

## Configuration
All backend configuration is managed via a `.env` file at the root. 
Copy the `.env.example` file:
```bash
cp .env.example .env
```
Ensure you provide a valid `TMDB_API_KEY` to enable metadata fetching.

---

## Security
- The application currently runs exclusively over `localhost` for personal, self-hosted usage.
- Authentication (RBAC, JWT) is not enforced in the local environment, allowing seamless personal access. 
- Ensure your `.env` containing your TMDB API keys is never committed to version control (`.gitignore` handles this automatically).

---

## How to Contribute?
1. Fork the repository.
2. Create a feature branch (`git checkout -b feat/my-new-feature`).
3. Follow the project's codebase knowledge and agent rules defined in `docs/` and `.agents/`.
4. Commit your changes strictly following Semantic Versioning commit naming (`feat:`, `fix:`, `chore:`).
5. Push the branch and open a Pull Request.

---

## What's Next?
- **Custom Lists**: Support for creating, managing, and viewing custom watchlists.
- **Granular Edits**: Advanced UI to edit watch dates, update ratings, and modify reviews directly from the frontend.
- **Personalized Recommendations**: Implementing `pgvector` to run embedding-based similarity searches across the local library.

---

## License
This project is open-source and available under standard MIT License provisions. See the LICENSE file for details.

---

## Acknowledgements
- [The Movie Database (TMDB)](https://www.themoviedb.org/) for providing the extensive API used for metadata enrichment.
- [TV Time](https://www.tvtime.com/) for the original tracking experience and GDPR export functionality.

---

## Author
Built by [me](https://www.github.com/fo56) (and Antigravity).