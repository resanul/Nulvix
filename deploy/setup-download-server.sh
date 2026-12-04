#!/usr/bin/env bash
# ==============================================================================
# Nulvix Hardened Download Server Setup Script (Ubuntu / Debian)
# - Zero secrets stored in script or web root
# - Dedicated non-root 'nulvix-deploy' user locked to /var/www/nulvix-downloads
# - Hardened read-only Nginx serving ONLY .exe and .zip with rate limiting
# - Automatic Let's Encrypt HTTPS (via custom domain or <ip-dashed>.sslip.io)
# - UFW firewall (22/80/443 only) + Fail2ban SSH protection
# - Built-in 'nulvix-stats' command to inspect real download counts
# ==============================================================================
set -euo pipefail

if [[ $EUID -ne 0 ]]; then
  echo "ERROR: Please run this script as root (sudo bash setup-download-server.sh)."
  exit 1
fi

SERVER_IP="${1:-129.154.254.138}"
DOMAIN="${2:-${SERVER_IP//./-}.sslip.io}"
CERTBOT_EMAIL="${3:-}"
DEPLOY_USER="nulvix-deploy"
DOWNLOAD_DIR="/var/www/nulvix-downloads"
LOG_FILE="/var/log/nginx/nulvix-downloads.log"

echo "=== [1/7] Installing Nginx, Certbot, UFW, Fail2ban, curl ==="
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y -qq nginx certbot python3-certbot-nginx ufw fail2ban curl

echo "=== [2/7] Creating restricted deploy user '${DEPLOY_USER}' & download directory ==="
if ! id "${DEPLOY_USER}" &>/dev/null; then
  useradd --system --create-home --shell /bin/bash "${DEPLOY_USER}"
fi

mkdir -p "${DOWNLOAD_DIR}"
chown -R "${DEPLOY_USER}:www-data" "${DOWNLOAD_DIR}"
chmod 750 "${DOWNLOAD_DIR}"

# Generate a dedicated ed25519 SSH keypair for GitHub Actions (stored only on server)
DEPLOY_SSH_DIR="/home/${DEPLOY_USER}/.ssh"
mkdir -p "${DEPLOY_SSH_DIR}"
if [[ ! -f "${DEPLOY_SSH_DIR}/github_actions_ed25519" ]]; then
  ssh-keygen -t ed25519 -N "" -C "nulvix-github-actions-deploy" -f "${DEPLOY_SSH_DIR}/github_actions_ed25519"
fi

# Restrict authorized_keys: no port-forwarding, no X11, no agent-forwarding, no PTY
PUB_KEY="$(cat "${DEPLOY_SSH_DIR}/github_actions_ed25519.pub")"
RESTRICTED_LINE="no-port-forwarding,no-X11-forwarding,no-agent-forwarding,no-pty ${PUB_KEY}"
if ! grep -Fq "${PUB_KEY}" "${DEPLOY_SSH_DIR}/authorized_keys" 2>/dev/null; then
  echo "${RESTRICTED_LINE}" >> "${DEPLOY_SSH_DIR}/authorized_keys"
fi

chown -R "${DEPLOY_USER}:${DEPLOY_USER}" "${DEPLOY_SSH_DIR}"
chmod 700 "${DEPLOY_SSH_DIR}"
chmod 600 "${DEPLOY_SSH_DIR}/authorized_keys" "${DEPLOY_SSH_DIR}/github_actions_ed25519"

echo "=== [3/7] Configuring hardened Nginx (rate limits + .exe/.zip allow-list) ==="
cat >/etc/nginx/conf.d/nulvix-ratelimit.conf <<'EOF'
limit_req_zone $binary_remote_addr zone=nulvix_dl_req:10m rate=10r/m;
limit_conn_zone $binary_remote_addr zone=nulvix_dl_conn:10m;
log_format nulvix_dl '$time_iso8601 | $remote_addr | $status | $body_bytes_sent | "$request" | "$http_referer" | "$http_user_agent"';
EOF

cat >/etc/nginx/sites-available/nulvix-downloads <<EOF
server {
    listen 80;
    listen [::]:80;
    server_name ${DOMAIN} ${SERVER_IP};

    server_tokens off;
    autoindex off;

    root ${DOWNLOAD_DIR};
    access_log ${LOG_FILE} nulvix_dl;
    error_log /var/log/nginx/nulvix-downloads-error.log warn;

    # Allow Let's Encrypt HTTP-01 ACME challenge
    location ^~ /.well-known/acme-challenge/ {
        default_type "text/plain";
        root /var/www/html;
    }

    # Health check endpoint (returns plain OK, exposes no files)
    location = /health {
        default_type text/plain;
        return 200 "Nulvix Download Mirror OK\n";
    }

    # Strictly allow ONLY Nulvix installer/package binary downloads (read-only GET/HEAD)
    location ~* ^/Nulvix-[A-Za-z0-9._-]+\.(exe|zip|deb|rpm|tar\.gz|AppImage)$ {
        limit_except GET HEAD { deny all; }
        limit_req zone=nulvix_dl_req burst=5 nodelay;
        limit_conn nulvix_dl_conn 3;

        add_header X-Content-Type-Options "nosniff" always;
        add_header X-Frame-Options "DENY" always;
        add_header Referrer-Policy "strict-origin-when-cross-origin" always;
        add_header Content-Disposition "attachment" always;
        add_header Cache-Control "public, max-age=3600" always;

        try_files \$uri =404;
    }

    # Block everything else (root listing, hidden files, scripts, probes)
    location / {
        return 404;
    }
}
EOF

rm -f /etc/nginx/sites-enabled/default
ln -sf /etc/nginx/sites-available/nulvix-downloads /etc/nginx/sites-enabled/nulvix-downloads
nginx -t
systemctl enable --now nginx
systemctl reload nginx

echo "=== [4/7] Hardening Firewall (UFW, OCI iptables) & Fail2ban ==="
if command -v iptables &>/dev/null; then
  REJECT_LINE="$(iptables -L INPUT --line-numbers -n 2>/dev/null | awk '/REJECT/ {print $1; exit}' || true)"
  for PORT in 80 443; do
    if ! iptables -C INPUT -p tcp -m state --state NEW -m tcp --dport "${PORT}" -j ACCEPT 2>/dev/null && \
       ! iptables -C INPUT -p tcp --dport "${PORT}" -j ACCEPT 2>/dev/null; then
      if [[ -n "${REJECT_LINE}" ]]; then
        iptables -I INPUT "${REJECT_LINE}" -p tcp -m state --state NEW -m tcp --dport "${PORT}" -j ACCEPT || \
        iptables -I INPUT "${REJECT_LINE}" -p tcp --dport "${PORT}" -j ACCEPT || true
      else
        iptables -I INPUT 1 -p tcp -m state --state NEW -m tcp --dport "${PORT}" -j ACCEPT || \
        iptables -I INPUT 1 -p tcp --dport "${PORT}" -j ACCEPT || true
      fi
    fi
  done
  if command -v netfilter-persistent &>/dev/null; then
    netfilter-persistent save || true
  fi
fi
ufw allow OpenSSH
ufw allow 'Nginx Full'
ufw --force enable
systemctl enable --now fail2ban

echo "=== [5/7] Issuing Let's Encrypt HTTPS Certificate for ${DOMAIN} ==="
mkdir -p /var/www/html
if [[ -n "${CERTBOT_EMAIL}" ]]; then
  certbot --nginx -d "${DOMAIN}" --non-interactive --agree-tos --email "${CERTBOT_EMAIL}" --redirect || true
else
  certbot --nginx -d "${DOMAIN}" --non-interactive --agree-tos --register-unsafely-without-email --redirect || true
fi

echo "=== [6/7] Mirroring current latest release (v1.1.1) from GitHub ==="
curl -fL --retry 3 -o "${DOWNLOAD_DIR}/Nulvix-Setup-v1.1.1.exe" \
  "https://github.com/resanul/Nulvix/releases/download/v1.1.1/Nulvix-Setup-v1.1.1.exe"
curl -fL --retry 3 -o "${DOWNLOAD_DIR}/Nulvix-win-x64.zip" \
  "https://github.com/resanul/Nulvix/releases/download/v1.1.1/Nulvix-win-x64.zip"
ln -sfn "${DOWNLOAD_DIR}/Nulvix-Setup-v1.1.1.exe" "${DOWNLOAD_DIR}/Nulvix-Setup-latest.exe"
ln -sfn "${DOWNLOAD_DIR}/Nulvix-win-x64.zip" "${DOWNLOAD_DIR}/Nulvix-win-x64-latest.zip"
chown -R "${DEPLOY_USER}:www-data" "${DOWNLOAD_DIR}"
chmod 644 "${DOWNLOAD_DIR}"/Nulvix-*.exe "${DOWNLOAD_DIR}"/Nulvix-*.zip

echo "=== [7/7] Installing 'nulvix-stats' download analytics helper ==="
cat >/usr/local/bin/nulvix-stats <<'EOF'
#!/usr/bin/env bash
LOG="/var/log/nginx/nulvix-downloads.log"
if [[ ! -f "$LOG" ]]; then
  echo "No download log yet at $LOG"
  exit 0
fi
echo "=== Nulvix Download Summary (HTTP 200) ==="
awk -F' \\| ' '$3 == "200" && $5 ~ /GET \/Nulvix-/ { count++; files[$5]++; ips[$2]=1 } END {
  printf "Total Completed Downloads: %d\n", count+0
  printf "Unique Client IPs:         %d\n\n", length(ips)
  for (f in files) printf "  %5d  %s\n", files[f], f
}' "$LOG" | sort -rn
echo ""
echo "=== Last 15 Downloads ==="
grep -E '\| 200 \|' "$LOG" | grep 'GET /Nulvix-' | tail -n 15
EOF
chmod +x /usr/local/bin/nulvix-stats

echo ""
echo "=============================================================================="
echo " NULVIX DOWNLOAD SERVER READY!"
echo "=============================================================================="
echo " HTTPS Download URL (Setup EXE): https://${DOMAIN}/Nulvix-Setup-latest.exe"
echo " HTTPS Download URL (Portable):  https://${DOMAIN}/Nulvix-win-x64-latest.zip"
echo " Health Check:                   https://${DOMAIN}/health"
echo " View Live Stats Anytime:        sudo nulvix-stats"
echo ""
echo " NEXT STEP — Add these 3 Secrets in GitHub Repo:"
echo "   Repo -> Settings -> Secrets and variables -> Actions -> New repository secret"
echo "   1) DEPLOY_HOST    = ${SERVER_IP}"
echo "   2) DEPLOY_USER    = ${DEPLOY_USER}"
echo "   3) DEPLOY_SSH_KEY = (output of: sudo cat ${DEPLOY_SSH_DIR}/github_actions_ed25519)"
echo ""
echo " IMPORTANT: Never commit or paste the private key into Git or public chats!"
echo "=============================================================================="
