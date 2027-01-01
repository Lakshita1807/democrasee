<h1 align="center">DemocraSee</h1>
<p align="center"><strong>A smarter way to understand India's elections.</strong></p>
<p align="center">
  <img alt="Node.js" src="https://img.shields.io/badge/Node.js-22%2B-339933?logo=nodedotjs&logoColor=white">
  <img alt="JavaScript" src="https://img.shields.io/badge/JavaScript-ES%20Modules-F7DF1E?logo=javascript&logoColor=black">
  <img alt="Google Gemini" src="https://img.shields.io/badge/Google-Gemini-4285F4?logo=google&logoColor=white">
  <img alt="Cloud Run" src="https://img.shields.io/badge/Google%20Cloud-Run-4285F4?logo=googlecloud&logoColor=white">
</p>
<p align="center"><a href="https://lakshita1807.github.io/democrasee/">Project documentation</a> · <a href="#getting-started">Run locally</a> · <a href="#features">Features</a></p>

> **Demo status:** the previous Cloud Run deployment is currently unavailable. The project documentation remains online; follow the local setup below to run the application.

---

## Overview

DemocraSee is a multilingual civic-education prototype built for Google Developer Prompt War 2025. It brings election information, interactive learning and AI-assisted explanations into a single web app to help users navigate the Indian electoral process.

## Features

| Module | What you can explore |
| --- | --- |
| AI ElectionGuide | Ask election-related questions using Google Gemini |
| Election timeline | Understand key stages of the electoral process |
| Eligibility checker | Explore basic voter eligibility criteria |
| Flashcards & quiz | Learn with interactive flashcards and a timed quiz |
| Civic resources | Mock voter ID guidance, helplines, parties and sample news |
| Multilingual UI | English, Hindi, Tamil and Bengali; additional languages use translation |
| Progress tracking | View quiz and flashcard progress |

## Technology

- **Frontend:** HTML, CSS, modular JavaScript, Lucide icons and Google Charts
- **Backend:** Node.js, Express, Helmet and rate limiting
- **Services:** Google Gemini, Cloud Translation, Firebase and Google Cloud Run
- **Testing:** Vitest and Playwright; Docker for containerization

```text
Browser UI ──► Express API ──► Google APIs
       │
       └────► Firebase / browser storage (learning progress)
```

## Getting started

Prerequisites: Node.js 22+ and npm. The optional AI and dynamic translation features also require a restricted Google API key and the corresponding APIs enabled.

```bash
git clone https://github.com/Lakshita1807/democrasee.git
cd democrasee
npm ci
cp .env.example .env
npm start
```

For Windows PowerShell, use `Copy-Item .env.example .env` instead of `cp`.

Set `GEMINI_API_KEY` in the server's local `.env` file. Optionally set a separate `TRANSLATION_API_KEY` and a Gemini model supported by your project (`GEMINI_MODEL`), then open `http://localhost:8080`. Never put a secret key in a public JavaScript file or commit it to Git.

## Project structure

```text
democrasee/
├── public/          # Browser UI, data and interactive modules
├── server.cjs       # Express server and API routes
├── tests/
│   ├── unit/        # Vitest tests
│   └── e2e/         # Playwright browser tests
├── Dockerfile
└── .env.example    # Environment variable template
```

## Testing locally

Stop any running application server first. The browser tests launch their own local server on port 8080.

```bash
npm ci
npm run test:unit
npx playwright install chromium
npm run test:e2e
```

The Playwright suite uses a local server and synthetic external-service responses; it never targets the hosted deployment and needs no Google credentials. Security regression assertions remain active and may reveal missing protections until runtime fixes are reviewed.

## Deployment & security notes

The application can run on Google Cloud Run. Configure the server API key through a runtime secret (e.g. Google Secret Manager); do not embed it in the Docker image or supply it to browser code. The server limits request size and frequency, validates input, sets security headers and renders chat text without HTML. The Docker build excludes environment files, installs locked production dependencies and runs as a non-root user. Before deploying, restrict browser Firebase keys appropriately, verify Firebase access rules, and review dependency alerts. Choose a currently supported Gemini model and configure runtime secrets in your own Google Cloud project.

The mock voter ID flow accepts only the fictional number `000000000000`; it does not verify identity or submit a government application. Do not enter passwords, private identity details or voter ID numbers in the AI assistant. Requests to Google AI/translation services are not an official election service.

## Limitations

This is a civic-learning prototype, not an official government service. Eligibility guidance and AI responses may be inaccurate or out of date; verify important information with the [Election Commission of India](https://www.eci.gov.in/). The sample news content is not a live feed. The repository does not claim production-grade security or uptime.

---

**Built by Lakshita Jain** · [GitHub](https://github.com/Lakshita1807)
