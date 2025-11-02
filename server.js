// Import required modules
const express = require('express');
const axios = require('axios');
const cors = require('cors');
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcrypt');
const session = require('express-session');
const path = require('path');
const crypto = require('crypto');

const app = express();
app.use(cors());
app.use(express.json());

// Setup session middleware with secure options
app.use(session({
  secret: '3de312e70ea6252a459c860a0d261d84e3b0d106b4c474cc23b67393a53fc6a8',
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    secure: false,
    maxAge: 1000 * 60 * 60 * 24 // 1 day
  }
}));

// Serve static files
app.use(express.static(path.join(__dirname, 'public')));

// KeyAuth Configuration
const KEYAUTH_CONFIG = {
  name: "VipPro",
  ownerid: "P67XwxOEbr",
  version: "1.0",
  apiUrl: "https://keyauth.win/api/1.3/"
};

// Redirect root to dashboard or login based on session
app.get('/', (req, res) => {
  if (req.session && req.session.user) {
    res.sendFile(path.join(__dirname, 'public', 'dashboard.html'));
  } else {
    res.sendFile(path.join(__dirname, 'public', 'login.html'));
  }
});

// Initialize SQLite database
const db = new sqlite3.Database('./users.db', (err) => {
  if (err) {
    console.error('Error opening database:', err.message);
  } else {
    console.log('Connected to SQLite database.');
    db.run(`CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE,
      password TEXT,
      key TEXT,
      last_hwid_reset INTEGER DEFAULT 0
    )`, (createErr) => {
      if (createErr) {
        console.error('Error creating users table:', createErr);
      } else {
        db.run(`PRAGMA table_info(users)`, (pragmaErr, rows) => {
          db.all(`PRAGMA table_info(users)`, (pragmaErr, columns) => {
            if (!pragmaErr) {
              const hasLastHwidReset = columns.some(col => col.name === 'last_hwid_reset');
              if (!hasLastHwidReset) {
                db.run(`ALTER TABLE users ADD COLUMN last_hwid_reset INTEGER DEFAULT 0`, (alterErr) => {
                  if (alterErr) {
                    console.error('Error adding last_hwid_reset column:', alterErr);
                  } else {
                    console.log('Successfully added last_hwid_reset column to existing users table');
                  }
                });
              }
            }
          });
        });
      }
    });
  }
});

// Helper function to generate session ID
function generateSessionId() {
  return crypto.randomBytes(16).toString('hex');
}

// Helper function to get HWID (hardware ID) - using a placeholder for web
function getHWID(req) {
  return crypto.createHash('md5').update(req.headers['user-agent'] || 'default').digest('hex');
}

// Helper function to initialize KeyAuth session
async function initKeyAuthSession(sessionid, hwid) {
  try {
    const response = await axios.get(KEYAUTH_CONFIG.apiUrl, {
      params: {
        type: 'init',
        ver: KEYAUTH_CONFIG.version,
        name: KEYAUTH_CONFIG.name,
        ownerid: KEYAUTH_CONFIG.ownerid,
        sessionid: sessionid,
        hwid: hwid
      }
    });
    return response.data;
  } catch (error) {
    console.error('KeyAuth init error:', error.response?.data || error.message);
    throw error;
  }
}

// Signup endpoint with KeyAuth integration
app.post('/signup', async (req, res) => {
  const { username, password, key } = req.body;
  if (!username || !password || !key) {
    return res.status(400).json({ error: 'Username, password, and key are required' });
  }

  try {
    const sessionid = generateSessionId();
    const hwid = getHWID(req);

    // Initialize KeyAuth session first
    const initResponse = await initKeyAuthSession(sessionid, hwid);
    console.log('KeyAuth init response:', initResponse);

    if (!initResponse.success) {
      return res.status(400).json({ error: initResponse.message || 'Failed to initialize session' });
    }

    // Use the sessionid returned by KeyAuth init
    const keyauthSessionId = initResponse.sessionid;

    // Register user with KeyAuth
    const keyauthResponse = await axios.get(KEYAUTH_CONFIG.apiUrl, {
      params: {
        type: 'register',
        username: username,
        pass: password,
        key: key,
        hwid: hwid,
        sessionid: keyauthSessionId,
        name: KEYAUTH_CONFIG.name,
        ownerid: KEYAUTH_CONFIG.ownerid
      }
    });

    console.log('KeyAuth registration response:', keyauthResponse.data);

    // Check if KeyAuth registration was successful
    if (keyauthResponse.data && keyauthResponse.data.success) {
      // Save user in local database after successful KeyAuth registration
      const hashedPassword = await bcrypt.hash(password, 10);
      db.run('INSERT INTO users (username, password, key) VALUES (?, ?, ?)', [username, hashedPassword, key], function(err) {
        if (err) {
          if (err.message.includes('UNIQUE constraint failed')) {
            return res.status(400).json({ error: 'Username already exists locally' });
          }
          return res.status(500).json({ error: 'Database error' });
        }
        res.json({ 
          success: true, 
          message: 'User registered successfully with KeyAuth!',
          keyauth: keyauthResponse.data
        });
      });
    } else {
      // KeyAuth registration failed
      const errorMessage = keyauthResponse.data?.message || 'KeyAuth registration failed';
      console.error('KeyAuth error:', errorMessage);
      res.status(400).json({ 
        error: errorMessage 
      });
    }
  } catch (error) {
    console.error('Signup error:', error.response?.data || error.message);
    res.status(500).json({ 
      error: error.response?.data?.message || 'Registration failed. Please check your license key.'
    });
  }
});

// Login endpoint with KeyAuth integration
app.post('/login', async (req, res) => {
  const { username, key } = req.body;
  if (!username || !key) {
    return res.status(400).json({ error: 'Username and password are required' });
  }

  try {
    const sessionid = generateSessionId();
    const hwid = getHWID(req);

    // Initialize KeyAuth session first
    const initResponse = await initKeyAuthSession(sessionid, hwid);
    console.log('KeyAuth init response:', initResponse);

    if (!initResponse.success) {
      return res.status(400).json({ error: initResponse.message || 'Failed to initialize session' });
    }

    // Use the sessionid returned by KeyAuth init
    const keyauthSessionId = initResponse.sessionid;

    // Login with KeyAuth
    const keyauthResponse = await axios.get(KEYAUTH_CONFIG.apiUrl, {
      params: {
        type: 'login',
        username: username,
        pass: key,
        hwid: hwid,
        sessionid: keyauthSessionId,
        name: KEYAUTH_CONFIG.name,
        ownerid: KEYAUTH_CONFIG.ownerid
      }
    });

    console.log('KeyAuth login response:', keyauthResponse.data);

    // Check if KeyAuth login was successful
    if (keyauthResponse.data && keyauthResponse.data.success) {
      const userData = keyauthResponse.data.info;
      
      // Save user session
      req.session.user = {
        username: userData.username,
        sessionid: keyauthSessionId,
        keyauthData: userData
      };

      res.json({ 
        success: true,
        user: {
          username: userData.username,
          expiration: userData.subscriptions?.[0]?.expiry || 'N/A',
          lastLogin: userData.lastlogin,
          hwid: userData.hwid,
          key: userData.key
        }
      });
    } else {
      const errorMessage = keyauthResponse.data?.message || 'Login failed';
      res.status(401).json({ error: errorMessage });
    }
  } catch (error) {
    console.error('Login error:', error.response?.data || error.message);
    res.status(401).json({ 
      error: error.response?.data?.message || 'Invalid username or password'
    });
  }
});

// Logout endpoint
app.post('/logout', (req, res) => {
  req.session.destroy(err => {
    if (err) {
      return res.status(500).json({ error: 'Logout failed' });
    }
    res.clearCookie('connect.sid');
    res.json({ success: true });
  });
});

// Endpoint to reset HWID with 3-day cooldown
app.post('/reset-hwid', async (req, res) => {
  if (!req.session || !req.session.user) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const username = req.session.user.username;
  const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;

  try {
    db.get('SELECT last_hwid_reset FROM users WHERE username = ?', [username], async (err, row) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      const lastReset = row?.last_hwid_reset || 0;
      const currentTime = Date.now();
      const timeSinceReset = currentTime - lastReset;

      if (lastReset > 0 && timeSinceReset < THREE_DAYS_MS) {
        const timeRemaining = THREE_DAYS_MS - timeSinceReset;
        const daysRemaining = Math.ceil(timeRemaining / (24 * 60 * 60 * 1000));
        const hoursRemaining = Math.ceil((timeRemaining % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000));
        return res.status(429).json({ 
          error: 'Cooldown active',
          message: `You can reset your HWID again in ${daysRemaining} day(s) and ${hoursRemaining} hour(s)`,
          timeRemaining: timeRemaining
        });
      }

      try {
        const sessionid = generateSessionId();
        const hwid = getHWID(req);

        const initResponse = await initKeyAuthSession(sessionid, hwid);
        if (!initResponse.success) {
          return res.status(400).json({ error: 'Failed to initialize KeyAuth session' });
        }

        const keyauthSessionId = initResponse.sessionid;
        const userData = req.session.user.keyauthData;

        const resetResponse = await axios.get(KEYAUTH_CONFIG.apiUrl, {
          params: {
            type: 'sethwid',
            user: username,
            hwid: 'reset',
            sessionid: keyauthSessionId,
            name: KEYAUTH_CONFIG.name,
            ownerid: KEYAUTH_CONFIG.ownerid
          }
        });

        console.log('KeyAuth reset HWID response:', resetResponse.data);

        if (resetResponse.data && resetResponse.data.success) {
          db.run(`INSERT INTO users (username, last_hwid_reset) 
                  VALUES (?, ?) 
                  ON CONFLICT(username) 
                  DO UPDATE SET last_hwid_reset = ?`, 
                  [username, currentTime, currentTime], (updateErr) => {
            if (updateErr) {
              console.error('Error updating last reset time:', updateErr);
            }
          });

          res.json({ 
            success: true, 
            message: 'HWID reset successfully! You can reset again in 3 days.' 
          });
        } else {
          res.status(400).json({ 
            error: resetResponse.data?.message || 'Failed to reset HWID' 
          });
        }
      } catch (keyauthError) {
        console.error('KeyAuth reset error:', keyauthError.response?.data || keyauthError.message);
        res.status(500).json({ 
          error: 'Failed to reset HWID with KeyAuth' 
        });
      }
    });
  } catch (error) {
    console.error('Reset HWID error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Endpoint to redeem/upgrade license key
app.post('/redeem', async (req, res) => {
  if (!req.session || !req.session.user) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const { licenseKey } = req.body;
  const username = req.session.user.username;

  if (!licenseKey) {
    return res.status(400).json({ error: 'License key is required' });
  }

  try {
    const sessionid = generateSessionId();
    const hwid = getHWID(req);

    const initResponse = await initKeyAuthSession(sessionid, hwid);
    if (!initResponse.success) {
      return res.status(400).json({ error: 'Failed to initialize KeyAuth session' });
    }

    const keyauthSessionId = initResponse.sessionid;

    const upgradeResponse = await axios.get(KEYAUTH_CONFIG.apiUrl, {
      params: {
        type: 'upgrade',
        username: username,
        key: licenseKey,
        sessionid: keyauthSessionId,
        name: KEYAUTH_CONFIG.name,
        ownerid: KEYAUTH_CONFIG.ownerid
      }
    });

    console.log('KeyAuth upgrade response:', upgradeResponse.data);

    if (upgradeResponse.data && upgradeResponse.data.success) {
      const loginResponse = await axios.get(KEYAUTH_CONFIG.apiUrl, {
        params: {
          type: 'login',
          username: username,
          pass: req.session.user.keyauthData?.key || licenseKey,
          hwid: hwid,
          sessionid: keyauthSessionId,
          name: KEYAUTH_CONFIG.name,
          ownerid: KEYAUTH_CONFIG.ownerid
        }
      });

      if (loginResponse.data && loginResponse.data.success) {
        req.session.user.keyauthData = loginResponse.data.info;
        
        res.json({ 
          success: true, 
          message: 'License key redeemed successfully! Your subscription has been upgraded.' 
        });
      } else {
        res.json({ 
          success: true, 
          message: 'License key redeemed! Please log out and log back in to see updated subscription.' 
        });
      }
    } else {
      res.status(400).json({ 
        error: upgradeResponse.data?.message || 'Failed to redeem license key' 
      });
    }
  } catch (error) {
    console.error('Redeem error:', error.response?.data || error.message);
    res.status(500).json({ 
      error: error.response?.data?.message || 'Failed to redeem license key. Please try again.' 
    });
  }
});

// Endpoint to get user data for dashboard
app.get('/userdata', (req, res) => {
  if (!req.session || !req.session.user) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  const user = req.session.user;
  const keyauthData = user.keyauthData || {};
  
  res.json({
    username: user.username,
    timeLeft: keyauthData.subscriptions?.[0]?.timeleft || 'N/A',
    lastLogin: keyauthData.lastlogin || 'N/A',
    licenseKey: keyauthData.key || 'N/A',
    hwid: keyauthData.hwid || 'N/A',
    expiry: keyauthData.subscriptions?.[0]?.expiry || null
  });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on http://0.0.0.0:${PORT}`);
});