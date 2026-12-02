# FreshKart

FreshKart is a MERN grocery-shopping application with a customer storefront and a seller workspace. Customers can browse and search a MongoDB-backed catalog, save delivery addresses, manage a cart, and place Cash on Delivery or Stripe Checkout orders. Sellers can add products, manage availability, and review orders.

## Contents

- [Features](#features)
- [Technology](#technology)
- [Project structure](#project-structure)
- [Application flows](#application-flows)
- [Run locally](#run-locally)
- [Configuration](#configuration)
- [Customer and seller routes](#customer-and-seller-routes)
- [API reference](#api-reference)
- [Data models and indexes](#data-models-and-indexes)
- [Catalog seed script](#catalog-seed-script)
- [Checks and performance diagnostics](#checks-and-performance-diagnostics)
- [Deployment notes](#deployment-notes)

## Features

### Customer storefront

- Browse all products or filter by category.
- Search the catalog and view product details and images.
- Register, sign in, and keep a session in an HTTP-only JWT cookie.
- Save and select delivery addresses.
- Add products to the cart, change quantities, and persist the cart for signed-in customers.
- Place COD orders or start a Stripe Checkout session.
- View eligible orders on the My Orders page.

### Seller workspace

- Sign in with the seller credentials configured for the deployment.
- Add products and upload product photos through Cloudinary.
- Change product availability and review placed orders.

### Product catalog

The product list API and MongoDB are the production data source. The repository also contains the original `dummyProducts` catalog and a manually run seed script for importing those records. The seed script is not run by the application at startup.

## Technology

| Area | Technology |
| --- | --- |
| Frontend | React 19, Vite 6, React Router 7, Tailwind CSS 4 |
| HTTP and application state | Axios, React Context |
| Backend | Node.js, Express 4 |
| Database | MongoDB Atlas, Mongoose 8 |
| Customer and seller sessions | JWT in HTTP-only cookies |
| Password hashing | bcryptjs |
| Product image uploads | Multer and Cloudinary |
| Online checkout | Stripe Checkout and a Stripe webhook endpoint |
| Deployment configuration | Vercel |

## Project structure

```text
client/
  public/                 Public static files and favicon
  src/
    assets/               Logo, icons, category/product images, and sample catalog
    components/            Shared customer and seller UI
    context/               Shared product, account, cart, and API state
    pages/                 Customer and seller route pages
    utils/                 Product image URL helper
  index.html
  vercel.json              Frontend deployment and SPA routing configuration
server/
  configs/                 MongoDB, Cloudinary, and Multer setup
  controllers/             Authentication, catalog, address, cart, and order handlers
  middlewares/              Customer and seller authorization
  models/                   Mongoose schemas
  routes/                   Express API route definitions
  scripts/                  Manually run maintenance and seed scripts
  server.js                 Express application startup
  vercel.json               API deployment configuration
```

## Application flows

### Authentication

Registration creates the account, sets the authentication cookie, and returns the authenticated user and cart state. The frontend enters the signed-in state immediately; a second login is not required. Login verifies the password hash and sets the same cookie. Password hashing settings are kept in the backend.

The demo-login endpoint is separate from ordinary registration and login. On first use, it creates the configured demo customer and a sample address in MongoDB.

### Cart and addresses

Cart changes update the customer’s local UI immediately and are synchronized through the authenticated cart API. Loading an authenticated session uses the cart returned with the account instead of posting the same cart back to the server.

The address API supports creating and listing saved addresses. The current application does not provide an address-edit endpoint; customers can select a saved address at checkout.

### Orders and payments

COD orders are written through the authenticated order API. Stripe orders create a Checkout session and rely on the `/stripe` webhook route for payment events. The customer return URL passes through `/loader?next=my-orders` before opening the order-history route. Completing a payment requires the configured Stripe credentials and webhook setup.

## Run locally

Use a current Node.js release and npm. Install the dependencies in each application directory:

```sh
cd server
npm install
```

In another terminal:

```sh
cd client
npm install
```

Create the environment files described in [Configuration](#configuration). Start the backend and frontend in separate terminals:

```sh
# Terminal 1: from server/
npm start
```

```sh
# Terminal 2: from client/
npm run dev
```

Vite normally serves the frontend at `http://localhost:5173`. The API defaults to port `4000`; `GET /` returns `API is Working`. The backend connects to MongoDB before it starts listening. If Atlas is unreachable, startup stops with a connection error instead of accepting requests that will sit in Mongoose’s command buffer.

### Available commands

Run client commands from `client/`:

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run build` | Build the frontend into `client/dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Run ESLint |

Run server commands from `server/`:

| Command | Purpose |
| --- | --- |
| `npm start` | Start the Express API |
| `npm run server` | Start the API using Nodemon |

Neither package currently defines an automated `test` script.

## Configuration

Keep real credentials in the deployment provider’s secret settings or in the local, ignored `server/.env` file. The current `client/.env` is tracked and contains only public Vite settings; never put secrets in it. Vite embeds `VITE_*` values in browser code.

### `server/.env`

| Variable | Required for | Description |
| --- | --- | --- |
| `MONGODB_URI` | Database access | Atlas connection URI; the server appends `/greencart` as the database name. |
| `JWT_SECRET` | Customer and seller sessions | Private signing secret. |
| `SELLER_EMAIL` | Seller login | Seller email configured for the deployment. |
| `SELLER_PASSWORD` | Seller login | Seller password configured for the deployment. |
| `CLOUDINARY_CLOUD_NAME` | Product image uploads | Cloudinary cloud name. |
| `CLOUDINARY_API_KEY` | Product image uploads | Cloudinary API key. |
| `CLOUDINARY_API_SECRET` | Product image uploads | Private Cloudinary API secret. |
| `STRIPE_SECRET_KEY` | Stripe Checkout | Private Stripe API key. |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook | Signing secret used to verify webhook events. |
| `PORT` | Optional | API port; defaults to `4000`. |
| `NODE_ENV` | Optional | Controls production cookie settings and development-only timing logs. |

### `client/.env`

| Variable | Description |
| --- | --- |
| `VITE_BACKEND_URL` | Backend origin, typically `http://localhost:4000` for local development. |
| `VITE_CURRENCY` | Currency symbol displayed for product and order prices. |

Only public configuration belongs in `client/.env`. Never put database, JWT, Cloudinary, seller, or Stripe secrets there.

## Customer and seller routes

| Path | Purpose |
| --- | --- |
| `/` and `/home` | Customer home page |
| `/products` | Product catalog, search, filtering, and pagination |
| `/products/:category` | Products in one category |
| `/products/:category/:id` | Product details |
| `/offer` | Products with a current lower offer price |
| `/bestSeller` | Current in-stock product selection |
| `/cart` | Cart and checkout options |
| `/add-address` | Add a delivery address |
| `/my-orders` | Customer order history |
| `/contact`, `/faq`, `/refund` | Customer information pages |
| `/loader?next=my-orders` | Stripe return transition to order history |
| `/seller` | Seller login or seller dashboard |
| `/seller/product-list` | Seller product and stock management |
| `/seller/orders` | Seller order list |

## API reference

Endpoints are relative to the API origin. Customer and seller protected endpoints require their respective HTTP-only cookies; Axios sends credentials with requests.

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/user/register` | Public | Register a customer and establish a session. |
| `POST` | `/api/user/login` | Public | Verify credentials and establish a session. |
| `GET` | `/api/user/is-auth` | Customer | Return the current customer and cart state. |
| `GET` | `/api/user/logout` | Customer | Clear the customer session. |
| `POST` | `/api/auth/demo-login` | Public | Sign in as the demo customer; creates its account/address on first use. |
| `POST` | `/api/seller/login` | Public | Verify configured seller credentials. |
| `GET` | `/api/seller/is-auth` | Seller | Check seller authorization. |
| `GET` | `/api/seller/logout` | Public | Clear the seller session. |
| `GET` | `/api/product/list` | Public | List catalog products. |
| `GET` | `/api/product/id` | Public | Fetch a product by ID; the current controller reads `id` from the request body. |
| `POST` | `/api/product/add` | Seller | Upload product images and create a product. |
| `POST` | `/api/product/stock` | Seller | Update product availability. |
| `POST` | `/api/cart/update` | Customer | Persist the customer’s cart. |
| `POST` | `/api/address/add` | Customer | Save a delivery address. |
| `GET` | `/api/address/get` | Customer | List saved delivery addresses. |
| `POST` | `/api/order/cod` | Customer | Place a Cash on Delivery order. |
| `POST` | `/api/order/stripe` | Customer | Create an online Checkout session. |
| `GET` | `/api/order/user` | Customer | List eligible orders for the signed-in customer. |
| `GET` | `/api/order/seller` | Seller | List eligible orders in the seller workspace. |
| `POST` | `/stripe` | Stripe | Receive and verify Stripe webhook events. |

The current address API supports add and list operations only; there is no address update route.

## Data models and indexes

The backend models are in `server/models/`:

| Model | Stored information |
| --- | --- |
| `User` | Name, unique email, password hash, and cart item quantities. |
| `Product` | Name, description, prices, image URLs, category, and availability. |
| `Address` | Customer ID and delivery contact/address fields. |
| `Order` | Customer, product quantities, total, address, payment type, status, and timestamps. |

Current schema indexes include the unique user email index, an address `userId` index, and order indexes on `(userId, createdAt)` and `createdAt`. Mongoose initializes model indexes when the database connection is available.

## Catalog seed script

`server/scripts/seedDummyProducts.js` reuses the `dummyProducts` array from `client/src/assets/assets.js` and maps its fields to the backend Product schema. It never runs automatically when the server starts.

From `server/`, inspect the default dry-run plan first:

```sh
node scripts/seedDummyProducts.js
```

The dry run connects to the configured database to identify records that match deterministic IDs but does not write records. After reviewing the output, run with `--apply` to insert missing products only:

```sh
node scripts/seedDummyProducts.js --apply
```

The script uses `$setOnInsert`, so it does not overwrite matching products. Install client dependencies before running it because it loads the existing client catalog and bundled image paths.

## Checks and performance diagnostics

The client provides production build and lint commands above. There is no automated test suite defined in either package. Backend JavaScript files can be syntax-checked with Node’s `--check` option.

When `NODE_ENV` is not `production`, the API logs method, path, status, and response time. MongoDB command monitoring logs command names and durations. These logs do not include request bodies. Development API timing is also logged by the frontend Axios client. These diagnostics are disabled for production requests.

## Deployment notes

- Configure environment variables in the appropriate deployment settings; keep secrets out of the repository and frontend environment.
- `client/vercel.json` configures the frontend single-page application fallback. `server/vercel.json` configures the API deployment.
- Update the CORS allowlist in `server/server.js` if the deployed frontend origin changes.
- Configure Stripe success/cancel URLs and the webhook endpoint for the deployment environment before processing payments.
- The database name is `greencart`, appended by `server/configs/db.js`.
