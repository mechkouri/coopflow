# Product specification

## Who it is for
Cooperatives in Morocco first (argan, food, ceramics, textiles, handicrafts) selling wholesale to retailers,
distributors, importers, hotels and restaurants. Each cooperative is an isolated workspace.

## Core chain
Products → Buyers → Wholesale orders → Production → Inventory → Traceability.

## Modules
- **Products and categories**: SKU, unit, wholesale price and currency, minimum order, lead time, low-stock level,
  photographs, specifications, public visibility.
- **Buyers**: private CRM with notes, tags and order history.
- **Orders**: draft to delivered, decimal totals computed by the database, status history, printable summary
  (explicitly not a tax invoice).
- **Quotation requests**: submitted on the public catalogue, reviewed and converted to orders.
- **Production**: batches from planned to completed; completion receives stock once.
- **Inventory**: append-only ledger, several warehouses, transfers, adjustments with a reason, no negative stock.
- **Traceability**: opt-in QR page per batch, revocable link, optional documents. No certification claims.
- **Catalogue**: public page per cooperative; prices hidden unless the cooperative shows them.
- **Dashboard, analytics, CSV exports, notifications, team and settings.**

## Everyday helpers
- **Quick actions** (Ctrl/Cmd+K): open a page, start a task or find a record.
- **What to produce**: open orders (requested to ready) plus each product's low-stock level, minus stock and
  planned or running batches. Starts a batch with the quantity filled in.
- **Order again**: a new draft from an earlier order. Buyer, lines and earlier prices are copied for review.
- **WhatsApp sharing**: the catalogue link or an order's status opens in WhatsApp; the user presses send.
- **Getting started** guide on the dashboard, and a bottom navigation bar on phones.

## Out of scope for now
Payments, legal invoicing, accounting, carrier integrations, currency conversion, AI features in the interface.
