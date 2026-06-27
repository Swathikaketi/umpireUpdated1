# Cricket Umpire

A simple cricket scoring app with a Spring Boot backend and a browser-based frontend.

## Project Structure

- `backend/` - Spring Boot API, JPA entities, repositories, and scoring endpoints
- `frontend/` - Single-page HTML/JavaScript client for umpire scoring and live audience view

## Features

- Register and log in as an umpire
- Create a live match and share a match code
- Push score updates ball by ball
- View live score updates from the audience page
- Track batting, bowling, overs, wickets, and extras

## Requirements

- Java 21 or newer
- Maven 3.9+
- A MySQL database named `umpire_scorecard`
- Python 3 if you want to serve the frontend with a local HTTP server

## Run the Backend

From the `backend/` folder:

```powershell
mvn spring-boot:run
```

The backend is configured to run on port `8082`.

## Run the Frontend

From the project root:

```powershell
python -m http.server 8000 --directory ./frontend
```

Open the frontend in your browser at:

```text
http://localhost:8000
```

## API Base URLs

- Auth API: `http://localhost:8082/auth`
- Score API: `http://localhost:8082/score`

## Notes

- The frontend talks to the backend over HTTP.
- If port `8082` is already in use, change `server.port` in `backend/src/main/resources/application.properties`.
- If you change the backend port, update the `API` and `SCORE` URLs in `frontend/app.js`.

## Useful Endpoints

- `POST /auth/register`
- `POST /auth/login`
- `POST /score/create`
- `POST /score/push`
- `POST /score/finish`
- `GET /score/live/{matchCode}`
