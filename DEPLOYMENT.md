# VeesTelecom Deployment & Handover Guide

## 1. Repository Branches
This repository holds three separate applications on independent branches. Do not merge them into each other.

| Branch | Application | Stack | Where to Host |
| :--- | :--- | :--- | :--- |
| `backend` | API & Purchase Cron Worker (`Server.js`) | Node.js / Express / Mongoose | VPS (PM2 + Nginx) or Render / Railway |
| `frontend` | Customer VTU Portal | React (`react-scripts`) | Vercel |
| `dashboard` | Admin Dashboard | React (`react-scripts`) | Vercel |

---

## 2. Database Restore (`VeeTelecom`)
1. Create a MongoDB Atlas cluster (or MongoDB 7+ instance) and a database user with read/write access.
2. Add your backend server's IP address (or `0.0.0.0/0` for dynamic cloud hosts) under **Network Access**.
3. Restore the `VeeTelecom-2026-11-23.archive.gz` dump:

    mongorestore --uri="mongodb+srv://<DB_USER>:<DB_PASSWORD>@<CLUSTER_HOST>/VeeTelecom" --gzip --archive=VeeTelecom-2026-11-23.archive.gz

---

## 3. Backend Deployment (`backend` branch)
In production, run two instances from the `backend` branch against the same `VeeTelecom` database:
- **`vee-api` (port `6000`):** Handles authentication, wallet funding, webhooks, and Agenda queue jobs.
- **`vee-purchase` (port `6001`):** Handles VTU purchases and `node-schedule` cron jobs (price syncs, webhook retries, and cleanup).

### VPS Setup (PM2)

    git clone -b backend https://github.com/chinyerevictoria363-tech/veestelecom.git /var/www/vee-api
    cd /var/www/vee-api && npm install
    # Add .env, then start:
    pm2 start Server.js --name vee-api

    git clone -b backend https://github.com/chinyerevictoria363-tech/veestelecom.git /var/www/vee-purchase
    cd /var/www/vee-purchase && npm install
    # Add .env with PORT=6001 and leave MY_ENV_SKIPPED unset so cron jobs run, then start:
    pm2 start Server.js --name vee-purchase
    pm2 save

Put Nginx with Certbot SSL in front of both ports (e.g., `api.yourdomain.com -> 6000` and `purchase.yourdomain.com -> 6001`).

### Backend `.env` Keys
- **Core:** `PORT`, `PORT_NUMBER`, `ACCESS_TOKEN_SECRET`, `AGENT_ACCOUNT_NAME`, `MY_ENV`, `MY_ENV_SKIPPED`, `MONGO_URL`
- **Payments:** `MONNIFY_API_ENDPOINT`, `MONNIFY_API_KEY`, `MONNIFY_SECRET_KEY`, `MONNIFY_CONTRACT_CODE`, `TEMP_PAYSTACK_KEY`
- **VTU & Billers:** `DATASTATION_URL`, `DATASTATION_KEY`, `MOAVOXPAY_API_ENDPOINT`, `MOAVOXPAY_API_KEY`, `TEETOP_API_ENDPOINT`, `TEETOP_API_KEY`, `VICKYBEST_API_ENDPOINT`, `VICKYBEST_API_KEY`, `PROVIDER_API_NAME`, `PROVIDER_API_ENDPOINT`, `PROVIDER_API_ENDPOINT2`, `PROVIDER_API_KEY`
- **Media & Email:** `CLOUDINARY_NAME`, `CLOUDINARY_KEY`, `CLOUDINARY_SECRET`, `IMAGE_URL`, `MAIL_USER`, `MAIL_PASS`

> Whitelist your new backend server's outbound IP on every VTU provider dashboard before going live, and update your Monnify/Paystack webhook URLs to your new API domain.

---

## 4. Customer Frontend (`frontend` branch on Vercel)
1. Import this repo into Vercel and set the **Production Branch** to `frontend`.
2. Leave build settings at defaults (`npm run build`, output folder `build`).
3. Set these environment variables:

    REACT_APP_BASE_URL=https://api.yourdomain.com
    REACT_APP_NAME=VeesTelecom
    REACT_APP_AGENT_NAME=VeesTelecom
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

## 5. Admin Dashboard (`dashboard` branch on Vercel)
1. Import this repo into Vercel as a second project and set the **Production Branch** to `dashboard`.
2. Leave build settings at defaults (`npm run build`, output folder `build`).
3. Set these environment variables:

    REACT_APP_BASE_URL=https://api.yourdomain.com
    REACT_APP_NAME=VeesTelecom
    REACT_APP_AGENT_NAME=VeesTelecom
    REACT_APP_AGENT_EMAIL=
    REACT_APP_AGENT_WHATSAPP=
    REACT_APP_AGENT_WHATSAPP_GROUP=
    REACT_APP_IMAGE_URL=
    REACT_APP_PAYSTACK_PUBLIC_KEY=
    REACT_APP_FLUTTERWAVE_PUBLIC_KEY=
    REACT_APP_MONNIFY_API_KEY=
    REACT_APP_MONNIFY_CONTRACT_CODE=
