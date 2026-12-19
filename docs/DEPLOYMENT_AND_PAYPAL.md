# MYFIT AR — Deployment, MySQL, and PayPal Configuration Guide

## 1. Architecture Overview

- **Frontend (`frontend/`)**: React + TypeScript + Vite + Tailwind CSS v4 + `@mediapipe/tasks-vision` (browser-side GPU/WASM Pose Landmarker + Segmentation). Deployable to **Vercel** or **Netlify** (with HTTPS enabled, required for `getUserMedia` camera access in production).
- **Backend (`backend/`)**: Laravel 13 + Sanctum + MySQL 8.0 + Private Local Storage + PayPal Subscriptions REST API v1. Deployable to Laravel-compatible PHP 8.2+ / 8.4 hosting (e.g., Laravel Forge, DigitalOcean, Render, AWS EC2).
- **GPU Photo Try-On Worker (Optional)**: Separate CUDA GPU microservice (`VTON_PROVIDER=external_http`), never assumed to run on free CPU hosting.

---

## 2. MySQL Database Setup

Create the MySQL schema (`myfit_ar`) and configure `backend/.env`:

```env
DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=myfit_ar
DB_USERNAME=root
DB_PASSWORD=your_mysql_password
```

Run migrations and seed categories, Free & Premium plans, and curated editorial garments:

```bash
cd backend
php artisan migrate --force
php artisan db:seed --force
php artisan storage:link
```

Seeded development accounts (`DatabaseSeeder`):
- **Admin**: `atelier-admin@myfitar.test` / `AtelierAdmin2026!`
- **Demo Member**: `camille@myfitar.test` / `AtelierStyle2026!`

---

## 3. PayPal Subscriptions Configuration (Sandbox & Live)

1. In the **PayPal Developer Dashboard**, create a REST API App (Sandbox for testing, Live for production).
2. Configure `backend/.env` (never expose secrets in `frontend/`):

```env
PAYPAL_MODE=sandbox
PAYPAL_CLIENT_ID=your_paypal_client_id
PAYPAL_CLIENT_SECRET=your_paypal_client_secret
PAYPAL_WEBHOOK_ID=your_webhook_id
PAYPAL_PLAN_ID=
```

3. Register a Webhook listener URL in PayPal pointing to:
   `https://api.your-domain.com/api/webhooks/paypal`
   Subscribe to events:
   - `BILLING.SUBSCRIPTION.ACTIVATED`
   - `BILLING.SUBSCRIPTION.RE-ACTIVATED`
   - `BILLING.SUBSCRIPTION.CANCELLED`
   - `BILLING.SUBSCRIPTION.SUSPENDED`
   - `BILLING.SUBSCRIPTION.EXPIRED`
   - `BILLING.SUBSCRIPTION.PAYMENT.FAILED`
   - `PAYMENT.SALE.COMPLETED`
   - `PAYMENT.SALE.DENIED`
4. Copy the generated **Webhook ID** into `PAYPAL_WEBHOOK_ID`.
5. **Security guarantees implemented in `PayPalSubscriptionService`**:
   - Premium never activates on frontend redirect (`?paypal_return=1`).
   - Return redirects trigger server-to-server `GET /v1/billing/subscriptions/{id}` verification.
   - Incoming webhooks are verified via `POST /v1/notifications/verify-webhook-signature` and deduplicated by unique `event_id` in `payment_webhooks`.
   - If recurring PayPal billing plans are unavailable for a merchant's country/account, the backend returns an explicit error and never simulates a successful subscription.

---

## 4. Production Deployment Checklist

- Serve both frontend and backend over **HTTPS** (required for WebRTC camera access on mobile and desktop browsers).
- Set `FRONTEND_URL=https://your-frontend-domain.com` and `APP_URL=https://api.your-domain.com` in `backend/.env`.
- Set `VITE_API_URL=https://api.your-domain.com` when building `frontend/` (`npm run build`).
- Run `php artisan config:cache && php artisan route:cache` on the Laravel production server.
