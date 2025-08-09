const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const session = require('express-session');
const path = require('path');
const dotenv = require('dotenv');
const {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse
} = require('@simplewebauthn/server');
const { isoBase64URL, isoUint8Array } = require('@simplewebauthn/server/helpers');

// Load environment variables
dotenv.config();

// Initialize Express app
const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors({
  origin: 'http://localhost:3000',
  credentials: true
}));
app.use(bodyParser.json());
app.use(session({
  secret: process.env.SESSION_SECRET || 'secret-key',
  resave: false,
  saveUninitialized: true,
  cookie: { secure: false } // Set to true in production with HTTPS
}));

// Serve static files from the frontend directory
app.use(express.static(path.join(__dirname, '../frontend')));

// In-memory user database (replace with a real database in production)
const users = new Map();

// WebAuthn configuration
const rpID = process.env.RP_ID || 'localhost';
const rpName = 'WebAuthn Demo App';
const rpOrigin = process.env.RP_ORIGIN || 'http://localhost:3000';

// Endpoint to serve the frontend
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

// Endpoint to begin registration
app.post('/api/register/start', async (req, res) => {
  const { username } = req.body;

  if (!username || typeof username !== 'string') {
    return res.status(400).json({ error: 'Username is required' });
  }

  // Check if the user already exists
  if (users.has(username)) {
    return res.status(400).json({ error: 'User already exists' });
  }

  // Generate a user ID
  const userId = username;

  // Create a new user
  const user = {
    id: userId,
    username,
    authenticators: [],
  };
  users.set(username, user);

  // Generate registration options
  const registrationOptions = await generateRegistrationOptions({
    rpName,
    rpID,
    userID: userId,
    userName: username,
    attestationType: 'none',
    authenticatorSelection: {
      residentKey: 'preferred',
      userVerification: 'preferred',
      authenticatorAttachment: 'platform'
    },
  });

  // Store the challenge in the session
  req.session.currentChallenge = registrationOptions.challenge;
  req.session.username = username;

  // Return the registration options to the client
  res.json(registrationOptions);
});

// Endpoint to complete registration
app.post('/api/register/verify', async (req, res) => {
  const { attestationResponse } = req.body;

  const username = req.session.username;
  const expectedChallenge = req.session.currentChallenge;

  if (!username || !expectedChallenge) {
    return res.status(400).json({ error: 'Registration session expired' });
  }

  const user = users.get(username);
  
  if (!user) {
    return res.status(400).json({ error: 'User not found' });
  }

  try {
    // Verify the attestation response
    const verification = await verifyRegistrationResponse({
      response: attestationResponse,
      expectedChallenge,
      expectedOrigin: rpOrigin,
      expectedRPID: rpID,
    });

    const { verified, registrationInfo } = verification;

    if (!verified || !registrationInfo) {
      return res.status(400).json({ error: 'Registration verification failed' });
    }

    // Add the authenticator to the user
    const { credentialID, credentialPublicKey, counter } = registrationInfo;

    const newAuthenticator = {
      credentialID: isoBase64URL.fromBuffer(credentialID),
      credentialPublicKey: isoBase64URL.fromBuffer(credentialPublicKey),
      counter,
    };

    user.authenticators.push(newAuthenticator);

    // Clear the challenge from the session
    req.session.currentChallenge = undefined;
    req.session.username = undefined;

    // Return success
    res.json({ 
      success: true,
      message: 'Registration successful',
      user: {
        id: user.id,
        username: user.username
      }
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(400).json({ error: error.message || 'Registration failed' });
  }
});

// Endpoint to begin authentication
app.post('/api/login/start', async (req, res) => {
  const { username } = req.body;

  if (!username || typeof username !== 'string') {
    return res.status(400).json({ error: 'Username is required' });
  }

  // Find the user
  const user = users.get(username);

  if (!user || !user.authenticators.length) {
    return res.status(400).json({ error: 'User not found or no authenticators registered' });
  }

  // Generate authentication options
  const authenticationOptions = await generateAuthenticationOptions({
    rpID,
    allowCredentials: user.authenticators.map(authenticator => ({
      id: isoBase64URL.toBuffer(authenticator.credentialID),
      type: 'public-key',
    })),
    userVerification: 'preferred',
  });

  // Store the challenge in the session
  req.session.currentChallenge = authenticationOptions.challenge;
  req.session.username = username;

  // Return the authentication options to the client
  res.json(authenticationOptions);
});

// Endpoint to complete authentication
app.post('/api/login/verify', async (req, res) => {
  const { assertionResponse } = req.body;

  const username = req.session.username;
  const expectedChallenge = req.session.currentChallenge;

  if (!username || !expectedChallenge) {
    return res.status(400).json({ error: 'Authentication session expired' });
  }

  const user = users.get(username);
  
  if (!user) {
    return res.status(400).json({ error: 'User not found' });
  }

  try {
    // Find the authenticator
    const authenticator = user.authenticators.find(
      auth => auth.credentialID === assertionResponse.id
    );

    if (!authenticator) {
      return res.status(400).json({ error: 'Authenticator not found' });
    }

    // Verify the assertion response
    const verification = await verifyAuthenticationResponse({
      response: assertionResponse,
      expectedChallenge,
      expectedOrigin: rpOrigin,
      expectedRPID: rpID,
      authenticator: {
        credentialID: isoBase64URL.toBuffer(authenticator.credentialID),
        credentialPublicKey: isoBase64URL.toBuffer(authenticator.credentialPublicKey),
        counter: authenticator.counter,
      },
    });

    const { verified, authenticationInfo } = verification;

    if (!verified || !authenticationInfo) {
      return res.status(400).json({ error: 'Authentication verification failed' });
    }

    // Update the authenticator counter
    authenticator.counter = authenticationInfo.newCounter;

    // Clear the challenge from the session
    req.session.currentChallenge = undefined;
    req.session.authenticated = true;

    // Return success
    res.json({ 
      success: true,
      message: 'Authentication successful',
      user: {
        id: user.id,
        username: user.username
      }
    });
  } catch (error) {
    console.error('Authentication error:', error);
    res.status(400).json({ error: error.message || 'Authentication failed' });
  }
});

// Endpoint to check authentication status
app.get('/api/auth/status', (req, res) => {
  if (req.session.authenticated && req.session.username) {
    const user = users.get(req.session.username);
    if (user) {
      return res.json({
        authenticated: true,
        user: {
          id: user.id,
          username: user.username
        }
      });
    }
  }

  res.json({ authenticated: false });
});

// Endpoint to logout
app.post('/api/logout', (req, res) => {
  req.session.destroy(err => {
    if (err) {
      return res.status(500).json({ error: 'Logout failed' });
    }
    res.json({ success: true, message: 'Logged out successfully' });
  });
});

// Start the server
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
