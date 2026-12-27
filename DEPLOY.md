# Deploy Freecamp for free

Freecamp runs as a small Node.js server. The server sends the built app and handles the `/api/*` routes. The easiest free host for this server is **Render** with a free Web Service. Render runs the Express server as it is, gives the site HTTPS (needed to install the app on a phone and to use location), and does not ask for a credit card.

Free plan limits: Render sleeps the service after 15 minutes with no visitors. The next visit takes about a minute to wake. The free plan includes 750 instance hours each month. See https://render.com/docs/free for current limits.

`render.yaml` and `.node-version` are included, so Render needs no manual settings.

## Put it online

1. Put this folder in a GitHub, GitLab, or Bitbucket repository.
2. Sign in at https://render.com and click **New +** → **Blueprint**.
3. Connect the repository and click **Apply**.
4. Wait for the first build. Open the `https://<service-name>.onrender.com` URL that Render shows.

If Render says the name `freecamp` is taken, change `name:` in `render.yaml`, push the change, and apply again.

## Settings (already in render.yaml)

| Setting | Value |
| --- | --- |
| Service type | Web Service |
| Runtime | Node |
| Plan | Free |
| Build command | `npm ci --include=dev && npm run build` |
| Start command | `npm start` |
| Port | Leave `PORT` unset. Render sets it to `10000` by default. The app uses `process.env.PORT` and listens on `0.0.0.0`. |
| Health check path | `/health` |
| Node.js version | `24.22.1`, from `.node-version` |

Freecamp needs no API keys and no environment variables. Do not set `PORT` yourself.

## Create the service by hand (optional)

In Render, click **New +** → **Web Service**, connect the repository, choose **Node**, choose the **Free** instance type, set the build command, start command, and health check path from the table above, and leave `PORT` unset. Render reads `.node-version`.

## Check the deploy

- `https://<your-service>.onrender.com/api/health` should return `{"ok":true,"service":"freecamp"}`.
- Open the site on your phone with a connection. After the first load, the browser can install it and can open the app shell without a signal.

## Notes

- Campsite search needs a connection. Saved sites stay in the phone's browser storage. Clearing browser data removes them.
- The first visit after the free service sleeps can take about a minute.
- No secrets are needed.
