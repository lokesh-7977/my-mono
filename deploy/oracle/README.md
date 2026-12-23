# Deploy the Scout API on Oracle Compute

Pull requests into `main` build and test the backend and its Nginx proxy. A backend change on `main`, or a manual run from `main`, publishes the tested image to GitHub Container Registry and deploys its digest over SSH.

## One-time setup

1. Use a Linux VM with Docker Engine, Docker Compose v2.20 or newer, Bash, curl and flock. The deployment user needs SSH key access, a writable home directory and permission to run Docker. For a private GHCR image, sign that user into `ghcr.io` with read-only package access.
2. Point the API hostname at the VM. Allow HTTPS (443) and HTTP redirects (80) in the OCI network rules and host firewall. Make SSH reachable from the deployment runner. The API listens only inside the Compose network.
3. Put the production settings from `apps/api/.env.example` in `/etc/scout-api/api.env`. Restrict read access to the deployment user and root. Set the real database URL, web/admin origins, integration settings and `NODE_ENV=production`. Provision a certificate for the API hostname at `/etc/scout-api/tls/fullchain.pem` with its key at `privkey.pem`. Reload Nginx after certificate renewal.
4. Set up MongoDB, which runs in the same Compose project as a single-node replica set. Prisma needs a replica set. MongoDB is not published on any host port.

   ```sh
   sudo install -d -m 755 /etc/scout-api/mongo
   openssl rand -base64 756 | sudo tee /etc/scout-api/mongo/keyfile >/dev/null
   sudo chown 999:999 /etc/scout-api/mongo/keyfile && sudo chmod 400 /etc/scout-api/mongo/keyfile
   pw=$(openssl rand -hex 24)
   printf 'MONGO_INITDB_ROOT_USERNAME=scout
MONGO_INITDB_ROOT_PASSWORD=%s
' "$pw" | sudo tee /etc/scout-api/mongo.env >/dev/null
   sudo chmod 600 /etc/scout-api/mongo.env
   echo "DATABASE_URL=mongodb://scout:$pw@mongo:27017/scout?authSource=admin&replicaSet=rs0"
   ```

   Put the printed `DATABASE_URL` in `/etc/scout-api/api.env`. The root user is created only when the `mongo-data` volume is first initialised. To change the password later, change it in MongoDB and in `api.env`. Editing `mongo.env` has no effect after that.

   To move data from Atlas, run this from the release directory after the first deployment:

   ```sh
   mongodump --uri "<atlas-url>" --archive=atlas.gz --gzip
   docker compose exec -T mongo mongorestore -u scout -p "$pw" --authenticationDatabase admin --archive --gzip --drop < atlas.gz
   ```

   Then apply the Prisma indexes with `prisma db push` and the 2dsphere index with `pnpm --filter api db:post-push`. The port is not published, so an SSH tunnel to the VM cannot reach MongoDB. Run these from a container on the Compose network, `docker run --rm --network scout-backend_default -e DATABASE_URL=... ...`, or use `docker compose exec mongo mongosh` for a shell.

   Back up the volume yourself, for example with a nightly `mongodump` to OCI Object Storage. `docker compose down -v` deletes the database.
5. Set repository variable `OCI_ARCH=arm64` for an Ampere VM. The default is AMD64. In the GitHub environment `production`, set variables `OCI_HOST`, `OCI_USER`, `API_HOSTNAME` and secrets `OCI_SSH_KEY`, `OCI_KNOWN_HOSTS`. The latter is the OpenSSH known_hosts line for OCI_HOST, verified against the VM's host key through an independent channel.

Each successful rollout records its Compose configuration and image digest under `~/scout-backend/current`. The release script restores the previous release if startup or the VM-local HTTPS probe fails. The final CI probe checks the public hostname. The root probe confirms API process and proxy availability. Database migrations and seed jobs are separate operational steps.

## Public website and API on one server

From the repository root on the server, use the existing Mongo replica set, API environment file and TLS setup described above. Set WEB_ORIGIN in the API environment to the HTTPS website origin. Point that hostname at the server and provision its certificate. Export NEXT_PUBLIC_GOOGLE_CLIENT_ID before building. The map key and WhatsApp number use the optional NEXT_PUBLIC_GOOGLE_MAP and NEXT_PUBLIC_WHATSAPP_NUMBER build arguments.

```sh
API_IMAGE=scout-api:local docker compose -f deploy/oracle/compose.yaml -f deploy/oracle/compose.web.yaml up -d --build --wait
```

Nginx serves the website and forwards /api requests on the same origin. Server-rendered pages reach the API over the private Docker network. Use the combined Compose command for subsequent releases on this host. The existing API-only release workflow applies the base Compose file, so disable that deployment on a host managed with the combined command.
