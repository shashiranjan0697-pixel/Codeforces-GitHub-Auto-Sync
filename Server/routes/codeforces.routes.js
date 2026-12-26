const express = require("express");
const router = express.Router();

const authMiddleware = require("../mddleware/auth.middleware");

const {
    codeforcesOAuth,
    codeforcesOAuthCallback,
    getCodeforcesStatus,
    syncCodeforcesSubmissions,
    manualSyncSubmission
} = require("../controller/codeforces.controller");


router.get("/oauth", authMiddleware, codeforcesOAuth);

router.get("/oauth/callback", authMiddleware, codeforcesOAuthCallback);

router.get("/status", authMiddleware, getCodeforcesStatus);

// Sync accepted Codeforces submissions to GitHub
router.post("/sync", authMiddleware, syncCodeforcesSubmissions);

router.post("/manual-sync", authMiddleware, manualSyncSubmission);


module.exports = router;