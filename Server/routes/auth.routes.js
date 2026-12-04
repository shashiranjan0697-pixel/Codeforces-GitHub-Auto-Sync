const express = require("express");

const router = express.Router();

const authMiddleware = require('../mddleware/auth.middleware');
const authController = require('../controller/auth.controller');


router.get("/github", authController.githubLogin);

router.get("/github/callback", authController.githubCallback);

router.get("/me", authMiddleware, authController.getCurrentUser);

router.get(
    "/github/verify-token",
    authMiddleware,
    authController.verifyGitHubToken
);

router.post(
    "/github/repository",
    authMiddleware,
    authController.createGitHubRepository
);

router.post(
    "/github/upload-solution",
    authMiddleware,
    authController.uploadCodeforcesSolution
);

router.post("/logout", authController.logout);

module.exports = router;