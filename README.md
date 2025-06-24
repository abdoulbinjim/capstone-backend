# capstone-helpdesk-backend
## Backend services for Capstone Helpdesk platform

This repository contains the backend services powering the **Capstone Innovations Helpdesk** platform. It handles ticket management, user authentication, role-based access, notifications, and integrations with frontend and third-party services.

---

## Purpose

The goal of this backend is to deliver a robust, scalable, and secure API for managing customer support interactions. It is designed to support internal agents, administrators, and external customers by providing a central support system that improves service delivery and team visibility.

---

## Tech Stack

| Component       | Technology            |
|----------------|------------------------|
| Language        | Node.js (Express) or Laravel |
| Database        | MongoDB                |
| Auth            | JWT / OAuth2           |
| Hosting         | AWS or Azure           |
| Notifications   | SendGrid (Email), Twilio (SMS - optional) |
| API Style       | REST                   |

---

## User Roles & Access

- **Customer**: Sign up, log in, raise tickets, view status updates.
- **Support Agent**: View assigned tickets, respond, escalate, or close.
- **Admin**: Manage users, assign tickets, manage knowledge base, access reports.

All APIs will enforce **Role-Based Access Control (RBAC)**.

---

## Core Features

### Ticketing System
- Create tickets with subject, description, priority, category, and attachments.
- Auto-generated reference ID.
- Escalation, reassignment, status tracking.
- Email alerts on status changes.

### Knowledge Base
- CRUD support for categorized articles.
- Search functionality.

### Notifications
- Email notifications for ticket creation, updates, and closure.
- Configurable templates.
- Optional SMS/Push via Twilio.

### Dashboard & Reports
- Admin: system-wide ticket metrics and exports.
- Agent: personal workload and ticket stats.

---

## MVP Constraints

- Phase 1 **excludes**:
  - Live chat
  - Multichannel support (e.g., social media, WhatsApp)

- 10–12 week delivery timeline.
- Budget may impact third-party integration levels.

---

## Getting Started

### 1. Clone the repo

```bash
git clone https://github.com/abdoulbinjim/capstone-helpdesk-backend.git
cd capstone-helpdesk-backend
