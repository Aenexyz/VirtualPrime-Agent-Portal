// Virtual Prime Portal: database settings.
//
// Firebase settings for the self-hosted portal (portal.virtualprime.link).
// The copy on claude.ai keeps this as null and uses Claude's built-in storage instead.
//
// These settings are not secret: Firebase web settings are designed to be public.
// Access is controlled by Firebase sign-in and the rules in firestore.rules.

window.VP_FIREBASE_CONFIG = {
  apiKey: "AIzaSyBWwQP1Bdjphoclk8G0ght1bO_s9FhiPCQ",
  authDomain: "virtualprime-agent-portal.firebaseapp.com",
  projectId: "virtualprime-agent-portal",
  storageBucket: "virtualprime-agent-portal.firebasestorage.app",
  messagingSenderId: "804580349739",
  appId: "1:804580349739:web:c080562d6664d78e8e176e"
};

// Address of the Cloudflare Worker that runs the AI prospect and review for mock calls
// (see worker/vp-ai-worker.js and the README). Leave empty to use guided, script-based calls.
window.VP_AI_URL = 'https://vp-ai.aenesis-jireh.workers.dev';
