# Deploy the Scout API on Oracle Compute

Pull requests into `main` build and test the backend and its Nginx proxy. A backend change on `main`, or a manual run from `main`, publishes the tested image to GitHub Container Registry and deploys its digest over SSH.

## One-time setup

1. Use a Linux VM with Docker Engine, Docker Compose v2.20 or newer, Bash, curl and flock. The deployment user needs SSH key access, a writable home directory and permission to run Docker. For a private GHCR image, sign that user into `ghcr.io` with read-only package access.
2. Point the API hostname at the VM. Allow HTTPS (443) and HTTP redirects (80) in the OCI network rules and host firewall. Make SSH reachable from the deployment runner. The API listens only inside the Compose network.
3. Put the production settings from `apps/api/.env.example` in `/etc/scout-api/api.env`. Restrict read access to the deployment user and root. Set the real database URL, web/admin origins, integration settings and `NODE_ENV=production`. Provision a certificate for the API hostname at `/etc/scout-api/tls/fullchain.pem` with its key at `privkey.pem`. Reload Nginx after certificate renewal.
4. Set repository variable `OCI_ARCH=arm64` for an Ampere VM. The default is AMD64. In the GitHub environment `production`, set variables `OCI_HOST`, `OCI_USER`, `API_HOSTNAME` and secrets `OCI_SSH_KEY`, `OCI_KNOWN_HOSTS`. The latter is the OpenSSH known_hosts line for OCI_HOST, verified against the VM's host key through an independent channel.

Each successful rollout records its Compose configuration and image digest under `~/scout-backend/current`. The release script restores the previous release if startup or the VM-local HTTPS probe fails. The final CI probe checks the public hostname. The root probe confirms API process and proxy availability. Database migrations and seed jobs are separate operational steps.
