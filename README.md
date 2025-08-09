# WebAuthn Demo with SimpleWebAuthn

This is a sample project to understand WebAuthn and passkeys using the [SimpleWebAuthn](https://simplewebauthn.dev/) library. The project includes both a frontend and backend implementation to demonstrate the complete passkey authentication flow.

## Overview

WebAuthn (Web Authentication) is a web standard that allows web applications to use passkeys for user authentication. This project demonstrates:

1. User registration with passkeys
2. User authentication (login) with passkeys
3. Basic session management

## Features

- Registration with passkeys
- Authentication with passkeys
- In-memory user storage (for demo purposes)
- Interactive UI with tabs for registration and login
- Session management

## Prerequisites

- Node.js and npm installed
- A WebAuthn-compatible browser (most modern browsers)
- A device with platform authenticator support (e.g., TouchID, FaceID, Windows Hello)

## Installation

1. Install the dependencies:
   ```
   npm install
   ```

2. Create a `.env` file with the following variables:
   ```
   PORT=3000
   RP_ID=localhost
   RP_ORIGIN=http://localhost:3000
   SESSION_SECRET=super-secret-key-change-in-production
   ```

## Usage

1. Start the server:
   ```
   npm start
   ```

   For development with auto-restart:
   ```
   npm run dev
   ```

2. Open your browser and navigate to `http://localhost:3000`

3. Register a new user by providing a username and following the prompts

4. Log in using the registered username and your passkey

## How It Works

### Registration Flow

1. User enters a username and submits the registration form
2. The server generates registration options with SimpleWebAuthn
3. The browser activates the platform authenticator (e.g., TouchID, FaceID)
4. The authenticator creates a new public-private key pair
5. The public key is sent to the server for storage
6. The private key is securely stored on the user's device
7. The server verifies the registration response and associates the public key with the user

### Authentication Flow

1. User enters their username and submits the login form
2. The server generates authentication options with SimpleWebAuthn
3. The browser activates the platform authenticator
4. The authenticator uses the private key to sign a challenge
5. The signed challenge is sent to the server for verification
6. The server verifies the signature using the stored public key
7. If verification is successful, the user is authenticated

## Resources

- [SimpleWebAuthn Documentation](https://simplewebauthn.dev/docs/)
- [WebAuthn Guide](https://webauthn.guide/)
- [Web Authentication API MDN](https://developer.mozilla.org/en-US/docs/Web/API/Web_Authentication_API)
