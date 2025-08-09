// Get SimpleWebAuthn browser module
const { startRegistration, startAuthentication } = SimpleWebAuthnBrowser;

// DOM elements
const tabBtns = document.querySelectorAll('.tab-btn');
const tabPanes = document.querySelectorAll('.tab-pane');
const registerForm = document.getElementById('register-form');
const loginForm = document.getElementById('login-form');
const registerStatus = document.getElementById('register-status');
const loginStatus = document.getElementById('login-status');
const statusMessage = document.getElementById('status-message');
const userInfo = document.getElementById('user-info');
const usernameDisplay = document.getElementById('username-display');
const logoutButton = document.getElementById('logout-button');

// Tab switching functionality
tabBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    const tabId = btn.dataset.tab;
    
    // Update active tab button
    tabBtns.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    
    // Update active tab pane
    tabPanes.forEach(pane => {
      pane.classList.remove('active');
      if (pane.id === tabId) {
        pane.classList.add('active');
      }
    });
  });
});

// Check authentication status on page load
async function checkAuthStatus() {
  try {
    const response = await fetch('/api/auth/status', {
      method: 'GET',
      credentials: 'include',
    });
    const data = await response.json();
    
    if (data.authenticated && data.user) {
      updateAuthStatus(true, data.user);
    } else {
      updateAuthStatus(false);
    }
  } catch (error) {
    console.error('Error checking auth status:', error);
    updateAuthStatus(false);
  }
}

// Update UI based on authentication status
function updateAuthStatus(isAuthenticated, user = null) {
  if (isAuthenticated && user) {
    statusMessage.textContent = 'Authenticated';
    statusMessage.classList.add('success');
    statusMessage.classList.remove('error');
    usernameDisplay.textContent = user.username;
    userInfo.classList.remove('hidden');
  } else {
    statusMessage.textContent = 'Not authenticated';
    statusMessage.classList.remove('success');
    statusMessage.classList.remove('error');
    userInfo.classList.add('hidden');
  }
}

// Registration form submission
registerForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  
  const username = document.getElementById('register-username').value.trim();
  
  if (!username) {
    showStatus(registerStatus, 'Username is required', false);
    return;
  }
  
  try {
    // Step 1: Get registration options from the server
    showStatus(registerStatus, 'Starting registration...', true);
    
    const optionsResponse = await fetch('/api/register/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username }),
      credentials: 'include',
    });
    
    if (!optionsResponse.ok) {
      const error = await optionsResponse.json();
      throw new Error(error.error || 'Failed to start registration');
    }
    
    const options = await optionsResponse.json();
    
    // Step 2: Create credentials using the WebAuthn browser API
    showStatus(registerStatus, 'Creating credentials with your authenticator...', true);
    
    const attResp = await startRegistration(options);
    
    // Step 3: Send the attestation response to the server for verification
    showStatus(registerStatus, 'Verifying with server...', true);
    
    const verificationResponse = await fetch('/api/register/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ attestationResponse: attResp }),
      credentials: 'include',
    });
    
    if (!verificationResponse.ok) {
      const error = await verificationResponse.json();
      throw new Error(error.error || 'Registration verification failed');
    }
    
    const verification = await verificationResponse.json();
    
    if (verification.success) {
      showStatus(registerStatus, 'Registration successful! You can now log in.', true);
      registerForm.reset();
      
      // Switch to login tab after successful registration
      setTimeout(() => {
        document.querySelector('[data-tab="login"]').click();
      }, 2000);
    } else {
      showStatus(registerStatus, 'Registration failed: ' + (verification.error || 'Unknown error'), false);
    }
  } catch (error) {
    console.error('Registration error:', error);
    showStatus(registerStatus, `Registration failed: ${error.message}`, false);
  }
});

// Login form submission
loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  
  const username = document.getElementById('login-username').value.trim();
  
  if (!username) {
    showStatus(loginStatus, 'Username is required', false);
    return;
  }
  
  try {
    // Step 1: Get authentication options from the server
    showStatus(loginStatus, 'Starting authentication...', true);
    
    const optionsResponse = await fetch('/api/login/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username }),
      credentials: 'include',
    });
    
    if (!optionsResponse.ok) {
      const error = await optionsResponse.json();
      throw new Error(error.error || 'Failed to start authentication');
    }
    
    const options = await optionsResponse.json();
    
    // Step 2: Use authenticator to generate an assertion
    showStatus(loginStatus, 'Authenticating with your passkey...', true);
    
    const asseResp = await startAuthentication(options);
    
    // Step 3: Send the assertion to the server for verification
    showStatus(loginStatus, 'Verifying with server...', true);
    
    const verificationResponse = await fetch('/api/login/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ assertionResponse: asseResp }),
      credentials: 'include',
    });
    
    if (!verificationResponse.ok) {
      const error = await verificationResponse.json();
      throw new Error(error.error || 'Authentication verification failed');
    }
    
    const verification = await verificationResponse.json();
    
    if (verification.success) {
      showStatus(loginStatus, 'Authentication successful!', true);
      loginForm.reset();
      updateAuthStatus(true, verification.user);
    } else {
      showStatus(loginStatus, 'Authentication failed: ' + (verification.error || 'Unknown error'), false);
    }
  } catch (error) {
    console.error('Authentication error:', error);
    showStatus(loginStatus, `Authentication failed: ${error.message}`, false);
  }
});

// Logout button handler
logoutButton.addEventListener('click', async () => {
  try {
    const response = await fetch('/api/logout', {
      method: 'POST',
      credentials: 'include',
    });
    
    const data = await response.json();
    
    if (data.success) {
      updateAuthStatus(false);
    }
  } catch (error) {
    console.error('Logout error:', error);
  }
});

// Helper function to show status messages
function showStatus(element, message, isSuccess) {
  element.textContent = message;
  element.style.display = 'block';
  
  if (isSuccess) {
    element.className = 'status-message success';
  } else {
    element.className = 'status-message error';
  }
}

// Initialize the page
checkAuthStatus();
