# WMS — Outbound Management

Mockup website for the **Outbound Management** module of the Warehouse Management System (WMS), built with a zero-dependency Node.js SOA backend and responsive Web UI.

## Features
- **UC-18: Create Outbound Transaction** (`Warehouse Staff`, `Super Admin`) — mandatory field validation, atomic stock reservation, and Saga compensation on failure
- **UC-19: Edit Outbound Transaction** (`Warehouse Staff`, `Warehouse Supervisor`, `Super Admin`) — pre-confirmation edit, stock reservation adjustment, Exception E1 (`Under Correction`) flagging/resolution, and cancellation
- **UC-20: View Outbound Transaction** (all 4 roles) — search, status, and date range filtering, transaction detail inspection, and simulated load error state
- **UC-21: Confirm Outbound Transaction** (`Warehouse Supervisor`, `Super Admin`) — stock commit (`onHand` deduction), Exception E1 post-confirmation reversal request/approval, and Exception E2 overdue reminders/escalation
- **Activity Log & Live SOA Trace** — `X-Correlation-Id` saga trace viewer and `ActivityLogService` audit logs (`Administrator`, `Super Admin`)
- **EN / ID Language Toggle** — English and Bahasa Indonesia UI support

## Prerequisites
- [Node.js](https://nodejs.org/) v20 or later (no `npm install` needed — zero external dependencies)

## Quick Start
```bash
npm start
```
Then open **http://localhost:3000** in your browser.

## Run Tests
```bash
npm test
```

## Demo Accounts (SRS Roles)
| Role | Username | Password |
| --- | --- | --- |
| Warehouse Staff | `staff` | `staff123` |
| Warehouse Supervisor | `supervisor` | `supervisor123` |
| Administrator | `admin` | `admin123` |
| Super Admin | `superadmin` | `superadmin123` |
