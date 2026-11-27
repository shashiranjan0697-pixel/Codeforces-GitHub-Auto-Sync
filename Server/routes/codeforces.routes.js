const express = require("express");
const router = express.Router();

const authMiddleware = require("../mddleware/auth.middleware");

const {
    codeforcesOAuth,
    codeforcesOAuthCallback
} = require("../controller/codeforces.controller");


router.get("/oauth", authMiddleware, codeforcesOAuth);

router.get("/oauth/callback", authMiddleware, codeforcesOAuthCallback);

module.exports = router;