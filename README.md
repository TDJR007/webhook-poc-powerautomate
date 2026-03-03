# Webhook-poc-powerautomate

> **Receive Outlook emails in your backend - no Graph API, no admin permissions required.**

A lightweight Express + TypeScript webhook server that pairs with a **Power Automate flow** to stream incoming emails straight to your local machine (or any server). Built as the data-ingestion layer for a RAG pipeline that learns from sales feedback emails.

---

## The Problem

You need programmatic access to an Outlook inbox - maybe to feed emails into an AI pipeline, log them, or trigger some processing. The obvious answer is the **Microsoft Graph API**, but that requires an Azure admin to grant application-level `Mail.Read` permissions. In most companies, that is a non-starter for a junior dev, especially for anything AI-related 💀️.

Other options explored and abandoned:

- **IMAP/POP3** - disabled on most corporate tenants
- **Exchange Web Services (EWS)** - deprecated and also needs admin consent
- **Shared mailboxes** - still needs an elevated Graph API scope

---

## The Solution

**Power Automate** already has delegated access to your mailbox the moment you log in. No admin needed. No scary OAuth consent screens. It just works.

The trick is to build a flow that fires on every new email and POSTs the email data to a webhook URL. A tiny Express server receives it, logs it, and hands the data off to whatever downstream process you need (in this case, a RAG pipeline).

```
Outlook Inbox
     |
     |  new email arrives
     v
Power Automate Flow
  (runs as you, no admin required)
     |
     |  HTTP POST with email as JSON
     v
Express Webhook Server  <--  ngrok (public HTTPS URL)
     |
     |  appends to webhook-log.json
     v
Your AI / RAG pipeline
```

---

## Prerequisites

- [Node.js](https://nodejs.org/) v18+
- [ngrok](https://ngrok.com/) - free account is fine
- A Microsoft 365 account with access to Power Automate ([make.powerautomate.com](https://make.powerautomate.com))

---

## 1. Install and Run the Server

```bash
npm install
npm run dev
```

Server starts on `http://localhost:3000`.

---

## 2. Expose it Publicly with ngrok

In a second terminal:

```bash
ngrok http 3000
```

Copy the `Forwarding` HTTPS URL - it looks like:

```
https://xxxx-xx-xx-xxx-xx.ngrok-free.app
```

This is the URL you will paste into Power Automate. Keep this terminal open - the URL changes every time you restart ngrok (on the free plan).

---

## 3. Set Up the Power Automate Flow

See [power-automate-instructions.md](power-automate-instructions.md) for detailed step-by-step instructions.

> **Tip:** Send yourself a test email after enabling the flow. Check the ngrok inspector at `http://127.0.0.1:4040` to see the raw request hit your server in real time.

---

## Endpoints

| Method | Path       | Description                                        |
|--------|------------|----------------------------------------------------|
| GET    | `/health`  | Health check - returns `{ status: "ok" }`          |
| ANY    | `/webhook` | Receives, logs, and saves the full request payload |

---

## Log File

Every incoming webhook hit is appended to `webhook-log.json` at the project root as a JSON array entry containing the timestamp, method, headers, query params, and full body.

```json
[
  {
    "timestamp": "2026-03-03T16:00:00.000Z",
    "method": "POST",
    "headers": {},
    "body": {
      "subject": "Re: Q1 Pipeline Review",
      "from": "manager@company.com",
      "body": "Great follow-up on Acme Corp..."
    }
  }
]
```

You can feed this file directly into a RAG ingestion script, a vector store upsert job, or anything else. I hope my 3 sleepless nights come of use to anyone facing a similar problem 🤡️

---

## Next Steps

- **Persistent URL** - deploy the server to Railway / Render / Azure Container Apps to get a stable public URL and drop the ngrok dependency entirely
- **Security** - add a bearer header in the Power Automate HTTP action and validate it in Express before processing any payload
- **RAG pipeline** - pipe `webhook-log.json` (or the live request handler) into your embedding + vector store ingestion workflow
