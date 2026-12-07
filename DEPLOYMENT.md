# VickyBest Deployment & Handover Guide

This repository contains the complete VickyBest VTU platform organized across three separate branches. Each branch holds an independent application—keep them separate and do not merge them into one another.

| Branch | Application | Stack | Recommended Host |
| :--- | :--- | :--- | :--- |
| `backend` | Core API, Purchase Worker & Reseller VTU API (`Server.js`) | Node.js / Express / Mongoose | VPS (PM2 + Nginx) or Render / Railway |
| `frontend` | Customer VTU Portal | React (`react-scripts`) | Vercel |
| `dashboard` | Admin Dashboard | React (`react-scripts`) | Vercel |

---

## 1. Database Setup (`VickyBestTelecom`)

1. Provision a MongoDB 7+ server or a MongoDB Atlas cluster and create a database user with read/write permissions.
2. Under **Network Access**, allow your backend server's IP address (or `0.0.0.0/0` if deploying on a cloud host with dynamic IPs).
3. Restore the `VickyBestTelecom-2026-12-07_1310.archive.gz` backup into your new database:

    mongorestore --uri="mongodb+srv://<DB_USER>:<DB_PASSWORD>@<CLUSTER_HOST>/VickyBestTelecom" --gzip --archive=VickyBestTelecom-2026-12-07_1310.archive.gz

*(If restoring into a self-hosted MongoDB instance, use `--uri="mongodb://<DB_USER>:<DB_PASSWORD>@<HOST>:27017/VickyBestTelecom?authSource=admin"`.)*

---

## 2. Backend Deployment (`backend` branch)

In production, the `backend` branch runs as three separate Node.js instances connected to the same `VickyBestTelecom` database so user traffic, purchase processing, and reseller API calls do not block one another:

* **`vicky-api` (port `3004`):** Serves `api.vickybestelecom.com`. Handles user authentication, wallet funding, payment webhooks, and scheduled background jobs.
* **`vicky-purchase` (port `3006`):** Serves `purchase.vickybestelecom.com`. Handles customer VTU purchase requests.
* **`vicky-vtuapi` (port `3005`):** Serves `vtuapi.vickybestelecom.com`. Handles external reseller and developer API requests.

> **Important:** Leave `MY_ENV_SKIPPED` unset on `vicky-api` so background cron jobs run there, and set `MY_ENV_SKIPPED=true` on both `vicky-purchase` and `vicky-vtuapi` so scheduled jobs do not run multiple times.

### VPS Setup with PM2

Clone the `backend` branch into three directories, add each service's `.env` file (templates are available on the `backend` branch as `api.env.example`, `purchase.env.example`, and `vtuapi.env.example`), and start them with PM2:

    git clone -b backend https://github.com/chinyerevictoria363-tech/veestelecom.git /var/www/vickybest/api
    cd /var/www/vickybest/api && npm install
    # Add .env (PORT=3004, PORT_NUMBER=3004)
    pm2 start Server.js --name vicky-api

    git clone -b backend https://github.com/chinyerevictoria363-tech/veestelecom.git /var/www/vickybest/purchase
    cd /var/www/vickybest/purchase && npm install
    # Add .env (PORT=3006, PORT_NUMBER=3006, MY_ENV_SKIPPED=true)
    pm2 start Server.js --name vicky-purchase

    git clone -b backend https://github.com/chinyerevictoria363-tech/veestelecom.git /var/www/vickybest/vtuapi
    cd /var/www/vickybest/vtuapi && npm install
    # Add .env (PORT=3005, PORT_NUMBER=3005, MY_ENV_SKIPPED=true)
    pm2 start Server.js --name vicky-vtuapi

    pm2 save

Configure Nginx with Certbot SSL in front of all three ports (`api.vickybestelecom.com -> 3004`, `purchase.vickybestelecom.com -> 3006`, and `vtuapi.vickybestelecom.com -> 3005`).

### Before Going Live
* Whitelist your new backend server's outbound IP address on your VTU provider dashboards (MoavoxPay, Teetop, etc.).
* Update your Monnify and Paystack webhook URLs to point to your new `api` domain.

---

## 3. Customer Frontend (`frontend` branch on Vercel)

1. Import this repository into Vercel and set the **Production Branch** to `frontend`.
2. Keep the default React build settings (`npm run build`, output directory `build`).
3. Add the following environment variables in Vercel (also listed in `.env.example` on the `frontend` branch):

    REACT_APP_BASE_URL=https://api.vickybestelecom.com
    REACT_APP_NAME=VickyBest
    REACT_APP_AGENT_NAME=VickyBest
    REACT_APP_AGENT_EMAIL=
    REACT_APP_AGENT_WHATSAPP=
    REACT_APP_AGENT_WHATSAPP_GROUP=
    REACT_APP_AGENT_FACEBOOK=
    REACT_APP_AGENT_INSTAGRAM=
    REACT_APP_AGENT_TWITTER=
    REACT_APP_API_DOC=
    REACT_APP_IMAGE_URL=
    REACT_APP_PAYSTACK_PUBLIC_KEY=
    REACT_APP_FLUTTERWAVE_PUBLIC_KEY=
    REACT_APP_MONNIFY_API_KEY=
    REACT_APP_MONNIFY_CONTRACT_CODE=

---

## 4. Admin Dashboard (`dashboard` branch on Vercel)

1. Import this repository into Vercel as a second project and set the **Production Branch** to `dashboard`.
2. Keep the default React build settings (`npm run build`, output directory `build`).
3. Add the following environment variables in Vercel (also listed in `.env.example` on the `dashboard` branch):

    REACT_APP_BASE_URL=https://api.vickybestelecom.com
    REACT_APP_NAME=VickyBest
    REACT_APP_AGENT_NAME=VickyBest
    REACT_APP_AGENT_EMAIL=
    REACT_APP_AGENT_WHATSAPP=
    REACT_APP_AGENT_WHATSAPP_GROUP=
    REACT_APP_IMAGE_URL=
    REACT_APP_PAYSTACK_PUBLIC_KEY=
    REACT_APP_FLUTTERWAVE_PUBLIC_KEY=
    REACT_APP_MONNIFY_API_KEY=
    REACT_APP_MONNIFY_CONTRACT_CODE=
