const express = require("express");

const router = express.Router();

const authMiddleware = require('../mddleware/auth.middleware');
const authController = require('../controller/auth.controller');

router.get("/github", authController.githubLogin);

router.get("/github/callback", authController.githubCallback);

router.get("/me", authMiddleware, authController.getCurrentUser);

router.post("/logout", authController.logout);

module.exports = router;