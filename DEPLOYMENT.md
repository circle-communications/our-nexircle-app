# Deployment Guide: Hostinger + GoDaddy Domain

This guide explains how to deploy your application to Hostinger hosting and connect your GoDaddy domain.

## Prerequisites

- Hostinger Business, Cloud, or VPS hosting plan (Node.js support required)
- GoDaddy domain name
- PostgreSQL database (you can use Hostinger's database or a cloud service like Neon)

## Build the Application

Before deploying, build the production version:

```bash
npm run build
```

This creates:
- `dist/` - Compiled server code
- `dist/public/` - Compiled frontend assets

## Required Environment Variables

Create these environment variables in your Hostinger hosting panel:

| Variable | Description | Example |
|----------|-------------|---------|
| `NODE_ENV` | Environment mode | `production` |
| `PORT` | Server port (Hostinger may assign this) | `3000` |
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://user:pass@host:5432/db` |
| `SESSION_SECRET` | Secret for session encryption | `your-secure-random-string` |

### Database Setup

You'll need a PostgreSQL database. Options:
1. **Hostinger VPS**: Install PostgreSQL on your VPS
2. **Cloud Database**: Use Neon, Supabase, or similar (recommended for managed hosting)

### Database Migration (Required)

After setting up your database and environment variables, you must run the database migration to create all required tables:

```bash
npm run db:push
```

This uses Drizzle to sync your database schema. Without this step, the application will fail to start because the required tables won't exist.

**Verification**: After migration, connect to your database and verify tables were created:
```sql
SELECT table_name FROM information_schema.tables WHERE table_schema = 'public';
```

## Deployment Options

### Option 1: Hostinger Managed Node.js (Business/Cloud Plans)

1. **Access hPanel**
   - Log in to Hostinger hPanel
   - Go to Websites → Add Website → Node.js Apps

2. **Connect GitHub (Recommended)**
   - Click "Connect GitHub" and authorize access
   - Select your repository
   - Configure:
     - **Build Command**: `npm install && npm run build && npm run db:push`
     - **Start Command**: `npm start`
     - **Node Version**: 20.x

3. **Set Environment Variables**
   - Add all required environment variables in the app settings

4. **Deploy**
   - Click Deploy and monitor the build logs

### Option 2: Hostinger VPS (Full Control)

1. **SSH into your VPS**
   ```bash
   ssh root@your-vps-ip
   ```

2. **Install Node.js 20.x**
   ```bash
   curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
   sudo apt install -y nodejs
   ```

3. **Install PM2 (Process Manager)**
   ```bash
   sudo npm install -g pm2
   ```

4. **Clone and Setup Application**
   ```bash
   git clone https://github.com/your-username/your-repo.git /var/www/app
   cd /var/www/app
   npm install
   npm run build
   npm run db:push  # Run database migrations
   ```

5. **Create Environment File**
   ```bash
   nano /var/www/app/.env
   ```
   
   Add your environment variables:
   ```
   NODE_ENV=production
   PORT=3000
   DATABASE_URL=postgresql://user:pass@host:5432/db
   SESSION_SECRET=your-secret-key
   ```

6. **Start with PM2**
   ```bash
   cd /var/www/app
   pm2 start ecosystem.config.cjs
   pm2 save
   pm2 startup
   ```

7. **Install and Configure Nginx**
   ```bash
   sudo apt install nginx -y
   sudo nano /etc/nginx/sites-available/app
   ```
   
   Add configuration:
   ```nginx
   server {
       listen 80;
       server_name yourdomain.com www.yourdomain.com;

       location / {
           proxy_pass http://localhost:3000;
           proxy_http_version 1.1;
           proxy_set_header Upgrade $http_upgrade;
           proxy_set_header Connection 'upgrade';
           proxy_set_header Host $host;
           proxy_set_header X-Real-IP $remote_addr;
           proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
           proxy_set_header X-Forwarded-Proto $scheme;
           proxy_cache_bypass $http_upgrade;
       }
   }
   ```
   
   Enable the site:
   ```bash
   sudo ln -s /etc/nginx/sites-available/app /etc/nginx/sites-enabled/
   sudo nginx -t
   sudo systemctl reload nginx
   ```

8. **Setup SSL with Let's Encrypt**
   ```bash
   sudo apt install certbot python3-certbot-nginx -y
   sudo certbot --nginx -d yourdomain.com -d www.yourdomain.com
   ```

## Connect GoDaddy Domain to Hostinger

### Method 1: Update Nameservers (Recommended)

1. **Get Hostinger Nameservers**
   - Log in to Hostinger hPanel
   - Go to Websites → Select your site
   - Find the nameservers (typically):
     - `ns1.dns-parking.com`
     - `ns2.dns-parking.com`

2. **Update GoDaddy Nameservers**
   - Log in to GoDaddy → My Products → Domains
   - Click the 3-dot menu next to your domain → Manage DNS
   - Scroll to Nameservers → Click "Change"
   - Select "I'll use my own nameservers"
   - Enter Hostinger nameservers
   - Click Save

3. **Wait for Propagation**
   - DNS changes take 1-24 hours (usually 2-6 hours)

### Method 2: Update A Records (Keep GoDaddy DNS)

1. **Get Hostinger IP**
   - In Hostinger hPanel, find your server's IP address

2. **Update GoDaddy A Records**
   - Log in to GoDaddy → Domain → Manage DNS
   - Add/Edit A Records:
     - **Name**: @ (root domain)
     - **Type**: A
     - **Value**: Your Hostinger IP
     - **TTL**: 600
   - Add www subdomain:
     - **Name**: www
     - **Type**: A
     - **Value**: Same Hostinger IP

## Post-Deployment Checklist

- [ ] Application is running and accessible
- [ ] Database connection is working
- [ ] SSL certificate is installed
- [ ] Domain is properly connected
- [ ] Environment variables are set correctly
- [ ] All background services are running

## Troubleshooting

### Build Fails
- Check Node.js version compatibility (requires 20.x)
- Verify all dependencies are in package.json
- Check build logs for specific errors

### Database Connection Issues
- Verify DATABASE_URL is correct
- Ensure database server allows connections from Hostinger IP
- Check if SSL is required for database connection

### Domain Not Connecting
- Wait full 24 hours for DNS propagation
- Use DNS checker tools to verify propagation
- Disable DNSSEC at GoDaddy if enabled

### Application Not Starting
- Check PM2 logs: `pm2 logs`
- Verify PORT environment variable matches Nginx config
- Ensure all required environment variables are set

## Updating the Application

For VPS deployment:
```bash
cd /var/www/app
git pull
npm install
npm run build
pm2 restart all
```

For managed Node.js hosting, push to GitHub and it will auto-deploy.
