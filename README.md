# FreshKartt

FreshKartt is a full-stack grocery shopping application built with MongoDB, Express, React, and Node.js. It includes a customer storefront, product and cart flows, COD and Stripe checkout, a seller operations dashboard, and a database-backed coupon system.

## Contents

- [Highlights](#highlights)
- [Technology](#technology)
- [Repository layout](#repository-layout)
- [Getting started](#getting-started)
- [Environment configuration](#environment-configuration)
- [Customer experience](#customer-experience)
- [Seller and coupon management](#seller-and-coupon-management)
- [Routes](#routes)
- [API reference](#api-reference)
- [Data models](#data-models)
- [Seed scripts](#seed-scripts)
- [Development commands and checks](#development-commands-and-checks)
- [Deployment notes](#deployment-notes)

## Highlights

### Customer storefront

- Browse the live product catalog, explore categories, search products, and view product details.
- Use FreshKartt product images and Cloudinary-hosted seller uploads.
- Create an account, sign in, or use the demo customer flow.
- Maintain a shopping cart and save delivery addresses.
- Place Cash on Delivery orders or continue to Stripe Checkout.
- Review order history and payment status.
- Create, edit, pause, and resume restock reminders for catalog products.
- Receive persistent in-app notifications when a restock is due and add the saved quantity directly to the cart.

### Offers and coupons

- Discover current product discounts and active coupons from the homepage and the Offers & Deals page.
- Filter deals by catalog category and sort by discount or price.
- Copy coupon codes or select available coupons from checkout.
- Validate coupons against the signed-in customer, cart subtotal, product/category restrictions, expiry, and usage rules.
- Apply one coupon to an order, see its discount in the summary, or remove it before checkout.
- Revalidate the coupon when cart contents change; checkout and order creation calculate the discount using backend data.

### Seller workspace

- View store analytics and order activity.
- Add products and manage catalog availability.
- Review orders, filter order records, and mark eligible orders as delivered.
- Create, edit, activate, or deactivate platform coupons and review their usage counts.

Coupon administration is restricted to the configured seller/admin account. Customer and seller sessions use separate HTTP-only JWT cookies.

## Technology

| Area | Stack |
| --- | --- |
| Frontend | React 19, Vite 6, React Router 7, Tailwind CSS 4 |
| UI state and HTTP | React Context, Axios, React Hot Toast |
| Backend | Node.js, Express 4 |
| Database | MongoDB, Mongoose 8 |
| Authentication | JWT cookies, bcryptjs password hashing |
| Product image uploads | Multer and Cloudinary |
| Online payments | Stripe Checkout and webhook handling |
| Deployment configuration | Vercel |

## Repository layout

```text
client/
  public/                 Static public files
  src/
    assets/               Brand, product, category, and UI assets
    components/           Shared storefront, navigation, and seller UI
    context/              Shared account, catalog, cart, and API state
    pages/                Customer and seller screens
    utils/                Frontend helpers, including product images
  vercel.json             Frontend SPA routing
server/
  configs/                MongoDB, Cloudinary, and upload setup
  controllers/            Authentication, product, cart, order, and coupon logic
  middlewares/            Customer and seller authorization
  models/                 Mongoose data models
  routes/                 Express API routes
  scripts/                Seed utilities and the scheduled restock processor
  server.js               API startup and route registration
  vercel.json             API deployment configuration
```

## Getting started

### Prerequisites

- A current Node.js LTS release and npm.
- MongoDB connection string for the backend.
- Cloudinary credentials to upload product images.
- Stripe keys and a configured webhook to use online checkout.

Install each app's dependencies:

```sh
cd server
npm install
```

In a second terminal:

```sh
cd client
npm install
```

Create `server/.env` and `client/.env` as described below. Start the API from `server/`:

```sh
npm start
```

Start the frontend from `client/` in another terminal:

```sh
npm run dev
```

Vite serves the client at `http://localhost:5173` by default. The API listens on port `4000` unless `PORT` is set. The backend connects to MongoDB before it starts accepting requests.

## Environment configuration

Keep private credentials in `server/.env` or the deployment provider's secret settings. Only public settings prefixed with `VITE_` belong in the client environment; Vite embeds them into browser code.

### `server/.env`

| Variable | Used for | Notes |
| --- | --- | --- |
| `MONGODB_URI` | Database | MongoDB connection URI. The app appends the `greencart` database name. |
| `JWT_SECRET` | Customer and seller sessions | Private secret used to sign session tokens. |
| `SELLER_EMAIL` | Seller/admin sign-in | The single configured platform operator account. |
| `SELLER_PASSWORD` | Seller/admin sign-in | Keep private; do not commit it. |
| `CLOUDINARY_CLOUD_NAME` | Product image uploads | Cloudinary account setting. |
| `CLOUDINARY_API_KEY` | Product image uploads | Cloudinary account setting. |
| `CLOUDINARY_API_SECRET` | Product image uploads | Private Cloudinary credential. |
| `STRIPE_SECRET_KEY` | Stripe Checkout | Required for online payment. |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhooks | Used to verify Stripe webhook signatures. |
| `PORT` | API listener | Optional; defaults to `4000`. |
| `NODE_ENV` | Runtime behavior | Controls production cookie flags and development diagnostics. |

### `client/.env`

```dotenv
VITE_BACKEND_URL=http://localhost:4000
VITE_CURRENCY=₹
```

`VITE_BACKEND_URL` is the API origin. `VITE_CURRENCY` controls the displayed currency symbol.

## Customer experience

### Offers and coupon flow

The homepage includes a coupon preview with live active coupons and copy-code actions. The **Offers & Deals** page (`/offer`) shows active coupons alongside products whose offer price is lower than their regular price. Categories are derived from the current catalog.

At checkout, customers can enter a coupon code or choose from available coupons. The backend checks coupon status and dates, minimum order, maximum discount, product/category eligibility, first-order requirements, customer allowlists, and usage limits. The server repeats validation and calculates the discount when it creates the order. Coupon usage is reserved during order creation and released when order/session creation fails or an online payment fails. Discounts do not stack.

### Cart, addresses, and orders

Signed-in customer cart changes are synchronized with the backend. The cart summary shows subtotal, coupon savings, shipping, tax, and total. Customers can add and select saved delivery addresses. The current address API supports adding and listing addresses; it does not include address editing or deletion.

COD orders are created through the order API. Online orders use Stripe Checkout; Stripe webhooks update payment state and clear the customer's cart after successful payment. The return page routes customers to their order history.

### Restock reminders and notifications

Signed-in customers can add up to 20 catalog products to one reminder, set an individual quantity for each, and share a schedule (3, 7, 15, 30, or a custom 1–365 days). They can edit, pause/resume, or delete the reminder from `/restock-reminders`. A product cannot belong to multiple reminders for the same customer. Reminders use in-app notifications because this repository has no email delivery service. Due notifications remain in MongoDB until dismissed and include an add-all-to-cart action. Existing single-product reminder records remain supported.

The API process does not run an in-memory scheduler. `server/scripts/processRestockReminders.js` is designed for a separate Render Cron Job that runs every 15 minutes. It claims due reminders with an expiring MongoDB lease, inserts one notification containing the reminder's product list idempotently using a unique reminder/due-date index, and advances the next date only after the notification is persisted. A missed run is picked up by the next run; delivery can be delayed by up to one schedule interval. The top-level `render.yaml` defines this worker separately from the API deployment.

### Demo catalog

If the live product API is unavailable, the frontend can use its bundled sample catalog for development. The UI labels this as demo data, keeps cart changes local, and disables checkout. Demo products are not live inventory.

## Seller and coupon management

The seller area is available at `/seller` after authentication with the credentials configured in `server/.env`. The dashboard includes store/order analytics, product management, order management, and a **Coupons** page.

Coupon fields include code, description, flat or percentage discount, minimum order value, optional maximum discount, start/expiry dates, total and per-customer usage limits, category and product restrictions, eligible customer IDs, first-order-only status, and activation status. Leave category and product restrictions empty to make a coupon broadly applicable. Coupon creation and updates are protected by seller authorization; regular customers cannot manage coupons.

## Routes

### Customer routes

| Path | Screen |
| --- | --- |
| `/` and `/home` | Homepage, categories, coupons, and featured products |
| `/products` | Product catalog |
| `/products/:category` | Products in a category |
| `/products/:category/:id` | Product details |
| `/offer` | Offers, coupons, and discounted products |
| `/coupons` | Public coupons or eligible coupons for the signed-in customer |
| `/restock-reminders` | Manage reminders and view due in-app notifications |
| `/bestSeller` | In-stock product selection |
| `/cart` | Cart, coupons, and checkout |
| `/add-address` | Add a delivery address |
| `/my-orders` | Customer order history |
| `/contact`, `/faq`, `/refund` | Customer information pages |
| `/loader?next=my-orders` | Stripe return transition to order history |

### Seller routes

| Path | Screen |
| --- | --- |
| `/seller` | Seller login or dashboard overview |
| `/seller/add-product` | Add a product |
| `/seller/product-list` | Product and stock management |
| `/seller/orders` | Order management |
| `/seller/coupons` | Platform coupon management |

## API reference

Endpoints are relative to the backend origin. Protected customer endpoints require the customer cookie; seller endpoints require the seller cookie. The frontend Axios client sends credentials with API requests.

### Customer and catalog APIs

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/user/register` | Public | Register a customer and start a session. |
| `POST` | `/api/user/login` | Public | Authenticate a customer. |
| `GET` | `/api/user/is-auth` | Customer | Read the current customer session. |
| `GET` | `/api/user/logout` | Customer | Clear the customer session. |
| `POST` | `/api/auth/demo-login` | Public | Sign in as the demo customer. |
| `GET` | `/api/product/list` | Public | Read catalog products. |
| `GET` | `/api/product/id` | Public | Fetch a product by ID. |
| `POST` | `/api/product/add` | Seller | Upload images and add a product. |
| `POST` | `/api/product/stock` | Seller | Change product availability. |
| `POST` | `/api/cart/update` | Customer | Persist cart quantities. |
| `POST` | `/api/address/add` | Customer | Add a delivery address. |
| `GET` | `/api/address/get` | Customer | List saved delivery addresses. |
| `GET` | `/api/coupon` | Public | List currently active coupons. |
| `GET` | `/api/coupon/mine` | Customer | List active coupons eligible for the signed-in customer. |
| `GET` | `/api/restock-reminders` | Customer | List the signed-in customer's reminders. |
| `POST` | `/api/restock-reminders` | Customer | Create a reminder with 1–20 products and per-product quantities. |
| `PUT` | `/api/restock-reminders/:id` | Customer | Update an owned reminder's products, quantities, or schedule. |
| `PATCH` | `/api/restock-reminders/:id/toggle` | Customer | Pause or resume an owned reminder. |
| `DELETE` | `/api/restock-reminders/:id` | Customer | Delete an owned reminder. |
| `GET` | `/api/restock-reminders/notifications` | Customer | List unread in-app restock notifications. |
| `PATCH` | `/api/restock-reminders/notifications/:id/read` | Customer | Dismiss an owned notification. |
| Worker | `npm run reminders:process` | Render Cron Job | Process due reminders and persist in-app notifications. |
| `POST` | `/api/coupon/validate` | Customer | Validate a coupon against cart items. |
| `POST` | `/api/order/cod` | Customer | Revalidate and place a COD order. |
| `POST` | `/api/order/stripe` | Customer | Revalidate and create a Stripe Checkout session. |
| `GET` | `/api/order/user` | Customer | List the signed-in customer's eligible orders. |
| `POST` | `/stripe` | Stripe | Verify and process Stripe webhook events. |

### Seller APIs

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/seller/login` | Public | Authenticate the configured platform operator. |
| `GET` | `/api/seller/is-auth` | Seller | Check seller authorization. |
| `GET` | `/api/seller/logout` | Public | Clear the seller cookie. |
| `GET` | `/api/seller/dashboard` | Seller | Read store analytics. |
| `GET` | `/api/seller/products` | Seller | Search and filter catalog products. |
| `GET` | `/api/seller/orders` | Seller | Search and filter orders. |
| `PATCH` | `/api/seller/orders/:id/delivered` | Seller | Mark an eligible order delivered. |
| `GET` | `/api/order/seller` | Seller | List eligible orders. |
| `GET` | `/api/coupon/manage` | Seller | List coupons and usage counts. |
| `POST` | `/api/coupon/manage` | Seller | Create a coupon. |
| `PUT` | `/api/coupon/manage/:id` | Seller | Update or activate/deactivate a coupon. |

## Data models

| Model | Main fields |
| --- | --- |
| `User` | Name, unique email, password hash, and cart quantities. |
| `Product` | Name, description, regular and offer prices, image URLs, category, and stock status. |
| `Address` | Customer ID and delivery contact/address fields. |
| `Order` | Customer, product quantities, amount, coupon code/discount, address, payment type/status, and timestamps. |
| `Coupon` | Unique code, discount rules, eligibility restrictions, active dates/status, and usage limits/count. |
| `RestockReminder` | Customer, 1–20 product/quantity entries, shared frequency, next due date, status, and scheduler claim lease. |
| `RestockNotification` | Idempotent due notification, customer, product snapshots, due date, and read status. |

Mongoose schemas are in `server/models/`. Orders are indexed by customer and creation date, and customer email is unique.

## Seed scripts

Seed scripts are manual operations; the API does not run them on startup. Review the dry-run output before applying changes to a database.

### Sample coupons

`server/scripts/seedCoupons.js` defines three starter examples: `WELCOME50`, `FRESH100`, and `FAMILY200`. Existing coupon records are preserved when the script runs.

From `server/`:

```sh
node scripts/seedCoupons.js
node scripts/seedCoupons.js --apply
```

The first command prints the coupons without writing to MongoDB. The second inserts only missing codes.

### Sample product catalog

`server/scripts/seedDummyProducts.js` imports the bundled sample product catalog from the frontend assets. It uses deterministic IDs and inserts missing products without overwriting existing records. Install client dependencies first because the script uses Vite to resolve bundled product images.

From `server/`:

```sh
node scripts/seedDummyProducts.js
node scripts/seedDummyProducts.js --apply
```

## Development commands and checks

Run client commands from `client/`:

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server. |
| `npm run build` | Create the production build in `client/dist/`. |
| `npm run preview` | Preview the production build locally. |
| `npm run lint` | Run ESLint. |

Run server commands from `server/`:

| Command | Description |
| --- | --- |
| `npm start` | Start the Express API. |
| `npm run server` | Start the API with Nodemon. |
| `npm run reminders:process` | Run the one-off due reminder worker; requires the configured MongoDB database. |

Neither package currently defines an automated test script. Backend JavaScript files can be syntax-checked with Node's `--check` option.

In non-production mode, the backend logs API method, path, status, response time, and MongoDB command timings. The frontend logs API request timings. Request bodies are not logged by these diagnostics.

## Deployment notes

- Set server secrets and runtime values in the deployment provider; never expose them as `VITE_*` variables.
- `client/vercel.json` configures SPA rewrites. `server/vercel.json` configures the API deployment.
- `render.yaml` defines a separate Render Cron Job for restock notifications. Configure `MONGODB_URI` for that service; Render schedules use UTC. The job can run independently of web-service sleep/restarts. See [Render Cron Jobs](https://render.com/docs/cronjobs) for service setup and pricing (Render applies a minimum monthly charge per Cron Job service).
- Update the CORS origin allowlist in `server/server.js` when the frontend domain changes.
- Configure the Stripe webhook URL and secrets for the deployed API before accepting online payments.
- The database connection adds the `greencart` database name in `server/configs/db.js`.
