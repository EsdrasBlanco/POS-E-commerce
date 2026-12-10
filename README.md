# POS & E-commerce Hybrid API

A production-ready RESTful API built with **NestJS**, **Prisma ORM 7**, and **PostgreSQL** that unifies physical counter Point-of-Sale (POS) operations, real-time centralized inventory ledgering (Kardex), an automated online E-commerce storefront, and outsourced delivery order logistics.

---

## Key Capabilities

- **Single Source of Truth Inventory & Kardex:** Atomic stock synchronization (`prisma.$transaction`) prevents overselling across physical counter sales and online checkouts. Every inventory change logs an immutable ledger entry (`IN`, `OUT_POS`, `OUT_ORDER`, `RETURN_CANCEL`, `ADJUSTMENT`).
- **In-Store Point of Sale (POS) & Cash Reconciliation:** Shift-based cash register management (`OPEN` / `CLOSED`) calculating exact physical cash expected in drawer (`openingAmount + CASH sales`) separately from digital payments (`CARD`, `TRANSFER_QR`), issuing instant counter receipts with frozen historical cost and sale prices.
- **Online Storefront & Customer Accounts:** Public catalog automatically hides out-of-stock (`stock = 0`) items and conceals internal acquisition costs (`costPrice`). Supports persistent shopping carts and multiple saved customer shipping addresses.
- **Outsourced Delivery Logistics Queue:** Tracks both automated web orders (`WEB`) and manual social-media orders (`SOCIAL_MEDIA`, e.g., Facebook Marketplace) across `PENDING` → `PAID` → `IN_TRANSIT` → `DELIVERED` / `CANCELLED`. Order totals reflect **strictly product prices** (third-party courier fees such as Uber/Yango are paid directly by the recipient upon delivery). Cancelling an order atomically restores stock to inventory.
- **Role-Based Access Control (RBAC):** Native `@nestjs/passport` + JWT authentication enforcing `ADMIN`, `CASHIER`, and `CUSTOMER` permissions, fully documented via **Swagger (OpenAPI)** at `/api/docs`.

---

## Entity-Relationship Diagram (12 Normalized Tables — 3NF)

```mermaid
erDiagram
    users ||--o{ customer_addresses : "has"
    users ||--o| carts : "owns"
    users ||--o{ orders : "places (web)"
    users ||--o{ orders : "registers (staff)"
    users ||--o{ cash_sessions : "opens / closes"
    users ||--o{ pos_sales : "processes"
    users ||--o{ inventory_movements : "executes"

    categories ||--o{ products : "groups"

    products ||--o{ inventory_movements : "tracks kardex"
    products ||--o{ pos_sale_items : "sold in POS"
    products ||--o{ cart_items : "added to"
    products ||--o{ order_items : "ordered in"

    cash_sessions ||--o{ pos_sales : "contains"
    pos_sales ||--|{ pos_sale_items : "details"

    carts ||--o{ cart_items : "contains"
    orders ||--|{ order_items : "details"

    users {
        int id PK
        string name
        string email UK
        string password
        string phone
        enum role "ADMIN | CASHIER | CUSTOMER"
        boolean isActive
        timestamptz createdAt
        timestamptz updatedAt
    }

    customer_addresses {
        int id PK
        int userId FK
        string label
        string addressLine
        string reference
        string city
        boolean isDefault
        timestamptz createdAt
        timestamptz updatedAt
    }

    categories {
        int id PK
        string name UK
        string description
        boolean isActive
        timestamptz createdAt
        timestamptz updatedAt
    }

    products {
        int id PK
        string sku UK
        string name
        string description
        string imageUrl
        decimal costPrice
        decimal salePrice
        int stock
        boolean isActive
        int categoryId FK
        timestamptz createdAt
        timestamptz updatedAt
    }

    inventory_movements {
        int id PK
        int productId FK
        int userId FK
        enum type "IN | OUT_POS | OUT_ORDER | RETURN_CANCEL | ADJUSTMENT"
        int quantity
        int previousStock
        int newStock
        string reason
        timestamptz createdAt
    }

    cash_sessions {
        int id PK
        int openedById FK
        int closedById FK
        enum status "OPEN | CLOSED"
        decimal openingAmount
        decimal expectedCash
        decimal closingAmount
        decimal difference
        string notes
        timestamptz openedAt
        timestamptz closedAt
    }

    pos_sales {
        int id PK
        string receiptNumber UK
        int cashSessionId FK
        int cashierId FK
        enum paymentMethod "CASH | CARD | TRANSFER_QR"
        decimal total
        timestamptz createdAt
    }

    pos_sale_items {
        int id PK
        int posSaleId FK
        int productId FK
        int quantity
        decimal unitCost
        decimal unitPrice
        decimal subtotal
    }

    carts {
        int id PK
        int userId FK, UK
        timestamptz createdAt
        timestamptz updatedAt
    }

    cart_items {
        int id PK
        int cartId FK
        int productId FK
        int quantity
    }

    orders {
        int id PK
        string orderNumber UK
        int userId FK "Nullable (Social Media)"
        int createdById FK "Nullable (Staff)"
        enum channel "WEB | SOCIAL_MEDIA | IN_PERSON"
        enum status "PENDING | PAID | IN_TRANSIT | DELIVERED | CANCELLED"
        enum paymentMethod "CASH | CARD | TRANSFER_QR"
        string customerName
        string customerPhone
        string shippingAddress
        string addressReference
        string notes
        decimal total "Strictly products only (no shipping)"
        timestamptz createdAt
        timestamptz updatedAt
    }

    order_items {
        int id PK
        int orderId FK
        int productId FK
        int quantity
        decimal unitCost
        decimal unitPrice
        decimal subtotal
    }
```

---

## Modular Architecture

```text
src/
├── auth/            # @nestjs/passport JWT strategy, login, customer registration, RBAC guards
├── user/            # Admin staff management (/users) & customer profile/addresses (/users/me)
├── categories/      # Public category listing & ADMIN catalog management
├── products/        # Storefront catalog (stock > 0, costPrice hidden) & Staff inventory + Kardex
├── cash-sessions/   # Register shift opening, live drawer totals & end-of-day cash reconciliation
├── pos-sales/       # Atomic counter checkout, receipt generation & OUT_POS stock deduction
├── cart/            # Persistent customer shopping cart with stock = 0 protection
├── orders/          # Web checkout, manual social-media orders, fulfillment queue & stock restore
├── prisma/          # Global Prisma 7 PostgreSQL driver-adapter service & exception filter
└── seed.ts          # Idempotent production/demo data seeder
```

---

## Pre-Seeded Demo Credentials

All seeded demo accounts use the password **`Password123!`**:

| Role | Email | Capabilities |
| :--- | :--- | :--- |
| **ADMIN** | `admin@shop.com` | Full system access, staff management, catalog/pricing, Kardex adjustments, cash audit |
| **CASHIER** | `cashier@shop.com` | Open/close cash register, process POS sales, register social-media orders, update order queue |
| **CUSTOMER** | `customer@shop.com` | Browse storefront, manage addresses & cart, checkout orders, track/cancel `PENDING` orders |
| **CUSTOMER** | `lucas@customer.com` | Pre-loaded with an active shopping cart ready for 1-click `POST /orders/checkout` |

---

## Local Setup & Commands

1. **Install dependencies:**
   ```bash
   pnpm install
   ```

2. **Configure environment variables (`.env`):**
   ```env
   DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/POS-E-commerce?schema=public"
   JWT_SECRET="replace-with-a-strong-random-secret"
   JWT_EXPIRES_IN="8h"
   PORT=3000
   ```

3. **Run database migrations & seed demo data:**
   ```bash
   npx prisma migrate deploy --config prisma7.config.ts
   pnpm db:seed
   ```

4. **Start the server:**
   ```bash
   pnpm start:dev
   ```
   - **API Health:** `http://localhost:3000/health`
   - **Interactive Swagger UI:** `http://localhost:3000/api/docs`

5. **Build & run unit tests:**
   ```bash
   pnpm build
   pnpm test
   ```

---

## Cloud Deployment (Supabase + Render)

- **Database:** Managed PostgreSQL on **Supabase**. Run `pnpm prisma:migrate:deploy` and `pnpm db:seed` against your Supabase connection string to initialize tables and demo data.
- **Web Service (Render):**
  - **Build Command:** `pnpm install --prod=false && pnpm build`
  - **Start Command:** `pnpm start:prod`
  - **Environment Variables:** `DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN=8h`

---

## License

Proprietary (`UNLICENSED`) — Copyright © Esdras Blanco. All rights reserved. Published for technical evaluation and portfolio showcase; commercial use or redistribution requires explicit permission from the author.

