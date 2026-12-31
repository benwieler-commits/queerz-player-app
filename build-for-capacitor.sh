#!/bin/bash
# Build script for Capacitor - Linux/Mac

echo "Creating www directory for Capacitor..."

# Remove old www directory if it exists
rm -rf www

# Create www directory
mkdir -p www

# Copy essential files
echo "Copying files..."
cp index.html www/
cp app.js www/
cp styles.css www/
cp manifest.json www/
cp service-worker.js www/
cp firebase-config.js www/
cp table-session.js www/
cp juice.js www/
cp firebase-broadcast.js www/
cp sound.js www/
cp stage.js www/
cp action-centre.js www/
cp character-lock.js www/
cp corrections.js www/
cp creator.js www/
cp downtime.js www/
cp journey.js www/
cp rest-sync.js www/
cp reward-picker.js www/
cp upgrades.js www/
cp creator.html www/
cp creator.css www/
cp creator-licenses.txt www/
mkdir -p www/shared && cp -R shared/. www/shared/
cp blank-character-v2.json www/
cp favicon.ico www/ 2>/dev/null || true

# Copy directories
echo "Copying directories..."
cp -r icons www/
cp -r images www/
cp -r characters www/

echo ""
echo "Build complete! www directory ready for Capacitor."
echo "Run: npx cap sync android"
