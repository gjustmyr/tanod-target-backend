# Backend Deployment Guide

This guide covers deploying the Node.js/Express backend to various platforms.

## Prerequisites

- Both repositories pushed to separate GitHub repos
- Backend repo: `tanod-target-backend`
- Frontend repo: (separate repository)

---

## 🚀 Deployment Options

### Option 1: Railway (Recommended - Easy & Free)

**1. Create account:** https://railway.app/

**2. Deploy from GitHub:**
- Click "New Project"
- Select "Deploy from GitHub repo"
- Choose `tanod-target-backend` repository
- Railway auto-detects Node.js

**3. Configure Environment Variables:**
```
DB_HOST=<your-railway-mysql-host>
DB_USER=<your-db-user>
DB_PASSWORD=<your-db-password>
DB_NAME=<your-db-name>
DB_PORT=3306
JWT_SECRET=your-super-secret-jwt-key-change-this
PORT=4000
NODE_ENV=production
```

**4. Add MySQL Database:**
- In Railway dashboard, click "New"
- Select "Database" → "MySQL"
- Railway automatically provides connection details
- Copy variables to your backend service

**5. Deploy:**
- Railway automatically deploys on git push
- Get your backend URL: `https://your-app.railway.app`

**Commands:**
```bash
# Install Railway CLI (optional)
npm i -g @railway/cli

# Login
railway login

# Link project
railway link

# Deploy
git push
```

---

### Option 2: Render (Free Tier)

**1. Create account:** https://render.com/

**2. Create Web Service:**
- Dashboard → "New" → "Web Service"
- Connect GitHub repo: `tanod-target-backend`
- Configure:
  - **Name:** `tanod-backend`
  - **Environment:** `Node`
  - **Build Command:** `npm install`
  - **Start Command:** `npm start`
  - **Plan:** Free

**3. Add Environment Variables:**
```
DB_HOST=<your-render-mysql-host>
DB_USER=<your-db-user>
DB_PASSWORD=<your-db-password>
DB_NAME=<your-db-name>
DB_PORT=3306
JWT_SECRET=your-super-secret-jwt-key
PORT=4000
NODE_ENV=production
```

**4. Create MySQL Database:**
- Dashboard → "New" → "PostgreSQL" (Free)
- Or use external MySQL (PlanetScale, AWS RDS)

**5. Deploy:**
- Click "Create Web Service"
- Auto-deploys on git push to main branch

---

### Option 3: Heroku

**1. Install Heroku CLI:**
```bash
npm install -g heroku
heroku login
```

**2. Create Heroku App:**
```bash
cd backend
heroku create tanod-backend
```

**3. Add MySQL Database:**
```bash
# Option A: ClearDB MySQL (Free tier)
heroku addons:create cleardb:ignite

# Get database URL
heroku config:get CLEARDB_DATABASE_URL

# Option B: JawsDB MySQL
heroku addons:create jawsdb:kitefin
```

**4. Set Environment Variables:**
```bash
heroku config:set JWT_SECRET=your-secret-key
heroku config:set NODE_ENV=production
```

**5. Deploy:**
```bash
git push heroku main
```

**6. View Logs:**
```bash
heroku logs --tail
```

---

### Option 4: Vercel (Serverless)

**1. Install Vercel CLI:**
```bash
npm i -g vercel
```

**2. Create `vercel.json` in backend root:**
```json
{
  "version": 2,
  "builds": [
    {
      "src": "index.js",
      "use": "@vercel/node"
    }
  ],
  "routes": [
    {
      "src": "/(.*)",
      "dest": "index.js"
    }
  ],
  "env": {
    "NODE_ENV": "production"
  }
}
```

**3. Deploy:**
```bash
cd backend
vercel
```

**4. Set Environment Variables:**
```bash
vercel env add DB_HOST
vercel env add DB_USER
vercel env add DB_PASSWORD
vercel env add DB_NAME
vercel env add JWT_SECRET
```

**Note:** Network monitoring features may be limited in serverless environment.

---

### Option 5: AWS EC2 (Full Control)

**1. Launch EC2 Instance:**
- Ubuntu 22.04 LTS
- t2.micro (free tier)
- Open ports: 22 (SSH), 80 (HTTP), 443 (HTTPS), 4000 (API)

**2. Connect via SSH:**
```bash
ssh -i your-key.pem ubuntu@your-ec2-ip
```

**3. Install Node.js:**
```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install Node.js 20
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

# Verify
node --version
npm --version
```

**4. Install MySQL:**
```bash
sudo apt install mysql-server -y
sudo mysql_secure_installation

# Create database
sudo mysql -u root -p
CREATE DATABASE tanod_db;
CREATE USER 'tanod_user'@'localhost' IDENTIFIED BY 'secure_password';
GRANT ALL PRIVILEGES ON tanod_db.* TO 'tanod_user'@'localhost';
FLUSH PRIVILEGES;
EXIT;
```

**5. Clone and Setup:**
```bash
cd /home/ubuntu
git clone https://github.com/your-username/tanod-target-backend.git
cd tanod-target-backend
npm install
```

**6. Create `.env` file:**
```bash
nano .env
```

Add:
```
DB_HOST=localhost
DB_USER=tanod_user
DB_PASSWORD=secure_password
DB_NAME=tanod_db
DB_PORT=3306
JWT_SECRET=your-secret-key
PORT=4000
NODE_ENV=production
```

**7. Install PM2 (Process Manager):**
```bash
sudo npm install -g pm2
pm2 start index.js --name tanod-backend
pm2 startup
pm2 save
```

**8. Setup Nginx (Reverse Proxy):**
```bash
sudo apt install nginx -y

# Create config
sudo nano /etc/nginx/sites-available/tanod
```

Add:
```nginx
server {
    listen 80;
    server_name your-domain.com;

    location / {
        proxy_pass http://localhost:4000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

```bash
# Enable site
sudo ln -s /etc/nginx/sites-available/tanod /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx
```

**9. Setup SSL (Optional):**
```bash
sudo apt install certbot python3-certbot-nginx -y
sudo certbot --nginx -d your-domain.com
```

---

### Option 6: DigitalOcean App Platform

**1. Create account:** https://www.digitalocean.com/

**2. Create App:**
- Apps → "Create App"
- Connect GitHub: `tanod-target-backend`
- Detected as: Node.js

**3. Configure:**
- **Name:** `tanod-backend`
- **Environment Variables:** Add all from `.env`
- **Build Command:** `npm install`
- **Run Command:** `npm start`

**4. Add Database:**
- Resources → "Add Resource" → "Database"
- Choose MySQL
- Copy connection details to environment variables

**5. Deploy:**
- Click "Deploy"
- Auto-redeploys on git push

---

## 📦 Prepare for Deployment

### 1. Create `.env.example` file:
```bash
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=
DB_NAME=tanod_db
DB_PORT=3306
JWT_SECRET=change-this-secret
PORT=4000
NODE_ENV=development
```

### 2. Add to `.gitignore`:
```
node_modules/
.env
temp/captures/*
temp/output/*
*.log
```

### 3. Update `package.json` scripts:
```json
{
  "scripts": {
    "start": "node index.js",
    "dev": "nodemon index.js",
    "migrate": "node migrations/run-migrations.js"
  },
  "engines": {
    "node": ">=18.0.0",
    "npm": ">=9.0.0"
  }
}
```

---

## 🔒 Security Checklist

- [ ] Strong JWT_SECRET in production
- [ ] Enable HTTPS/SSL
- [ ] Update CORS to specific frontend domain
- [ ] Use environment variables for sensitive data
- [ ] Enable rate limiting
- [ ] Keep dependencies updated
- [ ] Disable network monitoring in production (if not needed)
- [ ] Use secure database passwords
- [ ] Enable firewall rules
- [ ] Regular backups of database

---

## 🔄 CI/CD with GitHub Actions

Create `.github/workflows/deploy.yml`:

```yaml
name: Deploy Backend

on:
  push:
    branches: [main]

jobs:
  deploy:
    runs-on: ubuntu-latest
    
    steps:
    - uses: actions/checkout@v3
    
    - name: Setup Node.js
      uses: actions/setup-node@v3
      with:
        node-version: '18'
    
    - name: Install dependencies
      run: npm install
    
    - name: Run tests
      run: npm test
    
    - name: Deploy to Railway
      run: |
        npm i -g @railway/cli
        railway link ${{ secrets.RAILWAY_PROJECT_ID }}
        railway up
      env:
        RAILWAY_TOKEN: ${{ secrets.RAILWAY_TOKEN }}
```

---

## 🐛 Troubleshooting

### Database Connection Issues:
```bash
# Test connection
mysql -h <host> -u <user> -p<password> <database>
```

### Port Already in Use:
```bash
# Find process
lsof -i :4000
# Kill process
kill -9 <PID>
```

### Check Logs:
```bash
# Railway
railway logs

# Render
# View in dashboard

# PM2
pm2 logs tanod-backend

# Heroku
heroku logs --tail
```

---

## 📝 Post-Deployment

1. **Test API endpoints:**
```bash
curl https://your-backend-url.com/api/ping
```

2. **Update Frontend environment:**
Update frontend `environment.prod.ts` with deployed backend URL

3. **Monitor logs** for errors

4. **Setup monitoring:** Use services like New Relic, DataDog, or built-in platform monitoring

---

## 🔗 Next Steps

After backend is deployed:
1. Get your backend URL (e.g., `https://tanod-backend.railway.app`)
2. Update frontend environment configuration
3. Deploy frontend (see Frontend DEPLOYMENT.md)
4. Test full integration

---

## 💡 Cost Estimates

| Platform | Free Tier | Paid Tier |
|----------|-----------|-----------|
| Railway | $5 credit/month | $5-20/month |
| Render | Free (limited) | $7-25/month |
| Heroku | Eco $5/month | $25+/month |
| Vercel | Free | $20+/month |
| AWS EC2 | Free 1st year | $5-50/month |
| DigitalOcean | $200 credit | $5-50/month |

**Recommendation:** Railway or Render for easy setup, AWS EC2 for full control and network features.
