# 🚀 Raghu Deployment Guide

Complete guide to deploy Raghu to production environments.

## Quick Links
- [Local Development](#local-development)
- [AWS Deployment](#aws-deployment)
- [Docker Deployment](#docker-deployment)
- [Environment Setup](#environment-setup)
- [Post-Deployment](#post-deployment)

---

## Local Development

### Prerequisites
- Node.js 18+
- MongoDB local or Atlas
- Git

### Setup

```bash
# Clone repository
git clone https://github.com/Varan1997/raghu-delivery-platform.git
cd raghu-delivery-platform

# Install all dependencies
npm install  # Installs for all services

# Start development servers
npm run dev  # Starts all services on separate ports
```

### Individual Services
```bash
# Backend (5000)
cd backend && npm install && npm run dev

# Admin (5173)
cd admin-dashboard && npm install && npm run dev

# Partner App (8081)
cd partner-app && npm install && npm start

# Customer App (8084)
cd customer-app && npm install && npm start
```

---

## AWS Deployment

### Architecture
```
Route 53 (DNS)
    ↓
CloudFront (CDN)
    ↓
Application Load Balancer
    ↓
EC2 (Auto Scaling Group)
    ↓
RDS/MongoDB Atlas
    ↓
S3 (Static Assets)
```

### Step 1: Create EC2 Instance

```bash
# AWS Console → EC2 → Launch Instance
- AMI: Ubuntu Server 22.04 LTS
- Instance Type: t3.medium
- Key Pair: Create or select
- Security Group: Allow ports 80, 443, 5000
- Storage: 20GB gp3
```

### Step 2: Setup EC2 Instance

```bash
# SSH into instance
ssh -i your-key.pem ubuntu@your-ec2-ip

# Update system
sudo apt update && sudo apt upgrade -y

# Install Node.js
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt install -y nodejs

# Install PM2 (process manager)
sudo npm install -g pm2

# Install Nginx (reverse proxy)
sudo apt install -y nginx

# Install Git
sudo apt install -y git
```

### Step 3: Deploy Backend

```bash
# Clone repository
git clone https://github.com/Varan1997/raghu-delivery-platform.git
cd raghu-delivery-platform/backend

# Install dependencies
npm install --production

# Create .env.production
cat > .env.production << EOF
MONGODB_URI=mongodb+srv://user:pass@cluster.mongodb.net/raghu
JWT_SECRET=$(openssl rand -base64 32)
JWT_REFRESH_SECRET=$(openssl rand -base64 32)
NODE_ENV=production
API_PORT=5000
CORS_ORIGIN=https://yourdomain.com
EOF

# Start with PM2
pm2 start src/server.js --name "raghu-api" --env production
pm2 save
pm2 startup
```

### Step 4: Deploy Admin Dashboard

```bash
# Build
cd ../admin-dashboard
npm install --production
npm run build

# Upload to S3
aws s3 sync dist/ s3://your-bucket-name/admin/ --delete

# Or serve with Nginx
sudo cp -r dist /var/www/raghu-admin
```

### Step 5: Configure Nginx

```bash
# Create Nginx config
sudo nano /etc/nginx/sites-available/raghu

# Add:
server {
    listen 80;
    server_name yourdomain.com;
    
    # Redirect HTTP to HTTPS
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name yourdomain.com;
    
    # SSL certificates
    ssl_certificate /etc/ssl/certs/your-cert.crt;
    ssl_certificate_key /etc/ssl/private/your-key.key;
    
    # Admin Dashboard
    location / {
        root /var/www/raghu-admin;
        try_files $uri $uri/ /index.html;
    }
    
    # API Proxy
    location /api {
        proxy_pass http://localhost:5000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}

# Enable site
sudo ln -s /etc/nginx/sites-available/raghu /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx
```

### Step 6: SSL Certificate

```bash
# Using Let's Encrypt with Certbot
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d yourdomain.com
```

### Step 7: Deploy Mobile Apps

#### Partner App
```bash
# Build for production
cd partner-app
eas build --platform ios --release-channel production
eas build --platform android --release-channel production

# Submit to app stores
# iOS: App Store Connect
# Android: Google Play Console
```

#### Customer App
```bash
# Same process
cd customer-app
eas build --platform ios --release-channel production
eas build --platform android --release-channel production
```

---

## Docker Deployment

### Docker Compose

```yaml
# docker-compose.yml
version: '3.8'

services:
  backend:
    build: ./backend
    ports:
      - "5000:5000"
    environment:
      - MONGODB_URI=${MONGODB_URI}
      - JWT_SECRET=${JWT_SECRET}
      - NODE_ENV=production
    depends_on:
      - mongodb
    restart: unless-stopped

  mongodb:
    image: mongo:latest
    volumes:
      - mongo_data:/data/db
    ports:
      - "27017:27017"
    restart: unless-stopped

  admin:
    build: ./admin-dashboard
    ports:
      - "5173:5173"
    restart: unless-stopped

  nginx:
    image: nginx:alpine
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx.conf:/etc/nginx/nginx.conf
      - ./ssl:/etc/nginx/ssl
    depends_on:
      - backend
      - admin
    restart: unless-stopped

volumes:
  mongo_data:
```

### Dockerfile (Backend)

```dockerfile
FROM node:18-alpine

WORKDIR /app

# Copy package files
COPY backend/package*.json ./

# Install dependencies
RUN npm ci --only=production

# Copy application
COPY backend ./

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=40s --retries=3 \
  CMD node healthcheck.js

# Expose port
EXPOSE 5000

# Start application
CMD ["npm", "start"]
```

### Deploy with Docker

```bash
# Build images
docker-compose build

# Start services
docker-compose up -d

# Check status
docker-compose ps

# View logs
docker-compose logs -f backend

# Stop services
docker-compose down
```

---

## Kubernetes Deployment

### Setup K8s Cluster

```bash
# Using EKS, GKE, or AKS
# Example with minikube (local):

minikube start --cpus 4 --memory 8192

# Install kubectl
curl -LO "https://dl.k8s.io/release/$(curl -L -s https://dl.k8s.io/release/stable.txt)/bin/linux/amd64/kubectl"
```

### K8s Manifests

```yaml
# backend-deployment.yml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: raghu-backend
spec:
  replicas: 3
  selector:
    matchLabels:
      app: raghu-backend
  template:
    metadata:
      labels:
        app: raghu-backend
    spec:
      containers:
      - name: backend
        image: raghu-backend:latest
        ports:
        - containerPort: 5000
        env:
        - name: MONGODB_URI
          valueFrom:
            secretKeyRef:
              name: raghu-secrets
              key: mongodb-uri
        - name: JWT_SECRET
          valueFrom:
            secretKeyRef:
              name: raghu-secrets
              key: jwt-secret
        resources:
          limits:
            cpu: 500m
            memory: 512Mi
          requests:
            cpu: 250m
            memory: 256Mi

---
apiVersion: v1
kind: Service
metadata:
  name: raghu-backend
spec:
  selector:
    app: raghu-backend
  ports:
  - protocol: TCP
    port: 80
    targetPort: 5000
  type: LoadBalancer
```

### Deploy to K8s

```bash
# Create secrets
kubectl create secret generic raghu-secrets \
  --from-literal=mongodb-uri=$MONGODB_URI \
  --from-literal=jwt-secret=$JWT_SECRET

# Deploy
kubectl apply -f backend-deployment.yml
kubectl apply -f admin-deployment.yml

# Check deployment
kubectl get pods
kubectl get services
kubectl logs -l app=raghu-backend
```

---

## Environment Setup

### Production .env Files

**Backend (.env.production)**
```
MONGODB_URI=mongodb+srv://user:pass@cluster.mongodb.net/raghu
JWT_SECRET=<strong-random-secret-32-chars>
JWT_REFRESH_SECRET=<strong-random-secret-32-chars>
NODE_ENV=production
API_PORT=5000
API_URL=https://api.yourdomain.com
CORS_ORIGIN=https://yourdomain.com,https://admin.yourdomain.com
LOG_LEVEL=info
```

**Admin Dashboard (.env.production)**
```
VITE_API_URL=https://api.yourdomain.com/api/v1
VITE_APP_NAME=Raghu Admin
```

**Partner App (.env.production)**
```
API_BASE_URL=https://api.yourdomain.com/api/v1
APP_ENV=production
```

---

## Post-Deployment

### Monitoring Setup

```bash
# Install monitoring tools
npm install -g pm2-monitoring

# Enable PM2 monitoring
pm2 install pm2-auto-pull
pm2 install pm2-logrotate

# Monitor dashboard
pm2 monit
pm2 logs
```

### Database Backups

```bash
# Daily backup script
cat > /home/ubuntu/backup-db.sh << 'EOF'
#!/bin/bash
BACKUP_DIR="/backups/mongodb"
DATE=$(date +%Y%m%d_%H%M%S)

mongodump --uri="$MONGODB_URI" --out=$BACKUP_DIR/$DATE

# Keep last 7 days
find $BACKUP_DIR -type d -mtime +7 -exec rm -rf {} +
EOF

chmod +x /home/ubuntu/backup-db.sh

# Schedule with cron
0 2 * * * /home/ubuntu/backup-db.sh
```

### Health Checks

```bash
# API health check
curl -s https://api.yourdomain.com/api/v1/health

# Database connection
curl -s https://api.yourdomain.com/api/v1/db-health

# Admin dashboard
curl -s https://yourdomain.com/health
```

### SSL Certificate Renewal

```bash
# Auto-renewal with certbot
sudo systemctl enable certbot.timer
sudo systemctl start certbot.timer

# Manual renewal
sudo certbot renew --dry-run
```

---

## Troubleshooting

### Backend Issues
```bash
# Check logs
pm2 logs raghu-api

# Restart service
pm2 restart raghu-api

# Check port usage
lsof -i :5000
```

### Database Connection
```bash
# Test connection
node -e "const mongoose = require('mongoose'); mongoose.connect(process.env.MONGODB_URI).then(() => console.log('Connected')).catch(err => console.error(err))"
```

### Nginx Issues
```bash
# Check configuration
sudo nginx -t

# View error logs
sudo tail -f /var/log/nginx/error.log

# Restart Nginx
sudo systemctl restart nginx
```

---

## Performance Optimization

### Caching
```javascript
// Redis caching for API responses
npm install redis

// Cache partner locations for 30 seconds
cache.set(`partner:${id}:location`, data, 30)
```

### Database Optimization
```javascript
// Create indexes
db.orders.createIndex({ status: 1 })
db.partners.createIndex({ activeGroupId: 1 })
db.orders.createIndex({ "deliveryLocation": "2dsphere" })
```

### CDN Configuration
- Use CloudFront for admin dashboard
- Cache CSS/JS files for 1 year
- Cache HTML files for 5 minutes

---

## Scaling Strategy

### Phase 1 (MVP)
- Single EC2 instance
- Shared database
- CDN for static assets

### Phase 2 (Growth)
- Auto Scaling Group (2-5 instances)
- Load Balancer
- Read replicas for database

### Phase 3 (Enterprise)
- Kubernetes cluster
- Multiple regions
- Advanced caching (Redis)
- Microservices architecture

---

## Monitoring & Alerts

### Key Metrics
- CPU usage > 80%
- Memory usage > 85%
- API response time > 2s
- Error rate > 1%
- Database connection pool exhausted

### Alert Actions
- Scale up instances
- Restart services
- Notify team
- Create incidents

---

**Ready to deploy!** 🚀

For questions, open GitHub issues or contact the team.
