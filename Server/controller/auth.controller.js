const axios = require("axios");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");

const User = require("../model/user.model")

const {
    encryptToken,
    decryptToken
} = require("../utils/tokenEncryption.util");

const {
    ensureGitHubRepository,
    uploadProblemSolution
} = require("../services/github.services");


const githubLogin = async (req, res) => {

    try {

        // Generate random state for CSRF protection
        const state = crypto.randomBytes(32).toString("hex");

        // Store state in HTTP-only cookie
        res.cookie("oauth_state", state, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            maxAge: 10 * 60 * 1000
        });

        // GitHub authorization URL
        const githubURL = new URL(
            "https://github.com/login/oauth/authorize"
        );

        githubURL.searchParams.set(
            "client_id",
            process.env.GITHUB_CLIENT_ID
        );

        githubURL.searchParams.set(
            "redirect_uri",
            process.env.GITHUB_CALLBACK_URL
        );

        githubURL.searchParams.set(
            "scope",
            "read:user user:email public_repo"
        );

        githubURL.searchParams.set("state", state);

        return res.redirect(githubURL.toString());

    } catch (error) {

        console.error("GitHub Login Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to initiate GitHub login"
        });

    }
};




const githubCallback = async (req, res) => {
    try {
        const { code, state } = req.query;

        // 1. Check authorization code
        if (!code) {
            return res.status(400).json({
                success: false,
                message: "Authorization code missing"
            });
        }

        // 2. Verify OAuth state
        const savedState = req.cookies.oauth_state;

        if (!savedState || !state || state !== savedState) {
            res.clearCookie("oauth_state");

            return res.status(403).json({
                success: false,
                message: "Invalid OAuth state"
            });
        }

        res.clearCookie("oauth_state");

        // 3. Exchange authorization code for GitHub access token
        const tokenResponse = await axios.post(
            "https://github.com/login/oauth/access_token",
            {
                client_id: process.env.GITHUB_CLIENT_ID,
                client_secret: process.env.GITHUB_CLIENT_SECRET,
                code,
                redirect_uri: process.env.GITHUB_CALLBACK_URL
            },
            {
                headers: {
                    Accept: "application/json"
                }
            }
        );

        const githubAccessToken = tokenResponse.data.access_token;

        if (!githubAccessToken) {
            throw new Error("GitHub access token not received");
        }

        // Encrypt GitHub access token
        const encryptedAccessToken = encryptToken(githubAccessToken);

        // 4. Fetch GitHub user profile
        const userResponse = await axios.get(
            "https://api.github.com/user",
            {
                headers: {
                    Authorization: `Bearer ${githubAccessToken}`,
                    Accept: "application/vnd.github+json",
                    "X-GitHub-Api-Version": "2022-11-28"
                }
            }
        );

        const githubUser = userResponse.data;

        // 5. Find existing user or create a new user in MongoDB
        const user = await User.findOneAndUpdate(
            {
                githubId: String(githubUser.id)
            },
            {
                $set: {
                    username: githubUser.login,
                    avatar: githubUser.avatar_url,

                    githubAccessToken: {
                        encryptedData: encryptedAccessToken.encryptedData,
                        iv: encryptedAccessToken.iv,
                        authTag: encryptedAccessToken.authTag
                    }
                }
            },
            {
                returnDocument: 'after',
                upsert: true,
                runValidators: true,
                setDefaultsOnInsert: true
            }
        );

        // 6. Generate JWT
        const token = jwt.sign(
            {
                userId: user._id.toString(),
                githubId: user.githubId,
                username: user.username,
                avatar: user.avatar
            },
            process.env.JWT_SECRET,
            {
                expiresIn: "7d"
            }
        );

        // 7. Store JWT in HTTP-only cookie
        res.cookie("token", token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            maxAge: 7 * 24 * 60 * 60 * 1000
        });

        // 8. Send successful response
        return res.status(200).json({
            success: true,
            message: "GitHub authentication successful",
            user: {
                id: user._id,
                githubId: user.githubId,
                username: user.username,
                avatar: user.avatar
            }
        });

    } catch (error) {
        console.error(
            "GitHub Callback Error:",
            error.response?.data || error.message
        );

        return res.status(500).json({
            success: false,
            message: "GitHub authentication failed"
        });
    }
};



const getCurrentUser = async (req, res) => {
    try {
        return res.status(200).json({
            success: true,
            message: "User authenticated successfully",
            user: {
                githubId: req.user.githubId,
                username: req.user.username,
                avatar: req.user.avatar
            }
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};


const logout = (req, res) => {
    res.clearCookie("token", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax"
    });

    return res.status(200).json({
        success: true,
        message: "Logged out successfully"
    });
};



const verifyGitHubToken = async (req, res) => {
    try {
        // 1. Get logged-in user's ID
        const userId = req.user.userId;

        // 2. Find user and retrieve encrypted token
        const user = await User.findById(userId)
            .select("githubAccessToken");

        if (!user || !user.githubAccessToken?.encryptedData) {
            return res.status(404).json({
                success: false,
                message: "GitHub access token not found"
            });
        }

        // 3. Decrypt GitHub access token
        const githubAccessToken = decryptToken(
            user.githubAccessToken
        );

        // 4. Verify token using GitHub API
        const githubResponse = await axios.get(
            "https://api.github.com/user",
            {
                headers: {
                    Authorization: `Bearer ${githubAccessToken}`,
                    Accept: "application/vnd.github+json",
                    "X-GitHub-Api-Version": "2022-11-28"
                }
            }
        );

        // 5. Return GitHub profile information
        return res.status(200).json({
            success: true,
            message: "GitHub token is valid",
            github: {
                id: githubResponse.data.id,
                username: githubResponse.data.login
            }
        });

    } catch (error) {
        console.error(
            "GitHub Token Verification Error:",
            error.response?.data || error.message
        );

        return res.status(500).json({
            success: false,
            message: "Unable to verify GitHub access token"
        });
    }
};



const createGitHubRepository = async (req, res) => {
    try {
        const userId = req.user.userId;

        const repository = await ensureGitHubRepository(userId);

        return res.status(200).json({
            success: true,
            message: "GitHub repository is ready",
            repository
        });

    } catch (error) {
        console.error("GitHub Repository Error:", error.message);

        return res.status(500).json({
            success: false,
            message: error.message || "Unable to create GitHub repository"
        });
    }
};


const uploadCodeforcesSolution = async (req, res) => {
    try {
        const userId = req.user.userId;

        const {
            problemId,
            problemName,
            rating,
            language,
            sourceCode,
            contestId,
            problemUrl,
            submissionId,
            submissionUrl,
            statement,
            samples
        } = req.body;

        const result = await uploadProblemSolution(
            userId,
            {
                problemId,
                problemName,
                rating,
                language,
                contestId,
                problemUrl,
                submissionId,
                submissionUrl,
                statement,
                samples
            },
            sourceCode
        );

        return res.status(200).json({
            success: true,
            message: "Codeforces solution uploaded successfully",
            result
        });

    } catch (error) {

        console.error(
            "Solution Upload Error:",
            error.response?.data || error.message
        );

        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

module.exports = {
    githubLogin,
    githubCallback,
    getCurrentUser,
    logout,
    verifyGitHubToken,
    createGitHubRepository,
    uploadCodeforcesSolution
};