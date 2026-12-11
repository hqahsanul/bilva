# On the VPS (Ubuntu) — open ports for remote seed from your PC:
sudo ufw allow 8410/tcp comment 'bilva-app-backend'
sudo ufw allow 8900/tcp comment 'minio'
sudo ufw allow 8400/tcp comment 'bilva-backend'
sudo ufw reload
sudo ufw status numbered
