const crypto = require("crypto");
const axios = require("axios");
const jwt = require("jsonwebtoken");

const { getUserInfo } = require("../services/codeforces.services");

const VerificationChallenge = require("../model/verificaton.model");
const User = require("../model/user.model");


const codeforcesOAuth = async (req, res) => {


    try {
        // 1. Generate secure state and nonce
        const state = crypto.randomBytes(32).toString("hex");
        const nonce = crypto.randomBytes(32).toString("hex");

        // 2. Store them in an HTTP-only cookie
        res.cookie("cf_oauth_state", state, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            maxAge: 10 * 60 * 1000
        });

        res.cookie("cf_oauth_nonce", nonce, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            maxAge: 10 * 60 * 1000
        });

        // 3. Create Codeforces authorization URL
        const authURL = new URL(
            "https://codeforces.com/oauth/authorize"
        );

        authURL.searchParams.set("client_id", process.env.CODEFORCES_CLIENT_ID);
        authURL.searchParams.set("redirect_uri", process.env.CODEFORCES_CALLBACK_URL);
        authURL.searchParams.set("response_type", "code");
        authURL.searchParams.set("scope", "openid");
        authURL.searchParams.set("state", state);
        authURL.searchParams.set("nonce", nonce);

        // 4. Redirect user to Codeforces
        return res.redirect(authURL.toString());

    } catch (error) {
        console.error("Codeforces OAuth Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to initiate Codeforces authentication"
        });
    }
};



const codeforcesOAuthCallback = async (req, res) => {
    try {
        // 1. Get values returned by Codeforces
        const { code, state, error } = req.query;

        const savedState = req.cookies?.cf_oauth_state;
        const savedNonce = req.cookies?.cf_oauth_nonce;

        console.log("OAuth State Debug:", {
            receivedState: !!state,
            savedState: !!savedState,
            receivedNonce: !!savedNonce,
            cookiesReceived: Object.keys(req.cookies || {}),
            stateMatches: state === savedState
        });

        // 2. Clear temporary OAuth cookies
        res.clearCookie("cf_oauth_state");
        res.clearCookie("cf_oauth_nonce");

        // 3. Check whether user cancelled authorization
        if (error) {
            return res.status(400).json({
                success: false,
                message: "Codeforces authorization was cancelled."
            });
        }

        // 4. Validate state (protects against CSRF)
        if (
            !state ||
            !savedState ||
            state.length !== savedState.length ||
            !crypto.timingSafeEqual(
                Buffer.from(state),
                Buffer.from(savedState)
            )
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid OAuth state."
            });
        }

        if (!savedNonce || !code) {
            return res.status(400).json({
                success: false,
                message: "Missing OAuth code or nonce."
            });
        }

        // 5. Exchange authorization code for tokens
        const tokenResponse = await axios.post(
            "https://codeforces.com/oauth/token",
            new URLSearchParams({
                grant_type: "authorization_code",
                code,
                redirect_uri: process.env.CODEFORCES_CALLBACK_URL,
                client_id: process.env.CODEFORCES_CLIENT_ID,
                client_secret: process.env.CODEFORCES_CLIENT_SECRET
            }),
            {
                headers: {
                    "Content-Type": "application/x-www-form-urlencoded"
                }
            }
        );

        const { id_token } = tokenResponse.data;

        if (!id_token) {
            return res.status(400).json({
                success: false,
                message: "Codeforces did not return an ID token."
            });
        }

        // 6. Verify the ID token
        const claims = jwt.verify(
            id_token,
            process.env.CODEFORCES_CLIENT_SECRET,
            {
                algorithms: ["HS256"],
                issuer: process.env.CODEFORCES_ISSUER,
                audience: process.env.CODEFORCES_CLIENT_ID
            }
        );

        console.log("Codeforces Claims:", {
            sub: claims.sub,
            handle: claims.handle,
            rating: claims.rating
        });

        console.log("Logged-in User ID:", req.user.userId);

        // 7. Validate nonce
        if (claims.nonce !== savedNonce) {
            return res.status(401).json({
                success: false,
                message: "Invalid OAuth nonce."
            });
        }

        if (!claims.sub || !claims.handle) {
            return res.status(400).json({
                success: false,
                message: "Invalid Codeforces user information."
            });
        }

        // 8. Check whether this handle is already connected
        const existingUser = await User.findOne({
            "codeforces.handle": claims.handle,
            _id: { $ne: req.user.userId }
        });

        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: "This Codeforces account is already connected."
            });
        }

        // 9. Save Codeforces account in MongoDB
        const user = await User.findByIdAndUpdate(
            req.user.userId,
            {
                $set: {
                    "codeforces.handle": claims.handle,
                    "codeforces.verified": true,
                    "codeforces.verifiedAt": new Date()
                }
            },
            {
                returnDocumen: 'after',
                runValidators: true
            }
        );

        console.log("Updated User Codeforces:", user?.codeforces);

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found."
            });
        }

        // 10. Success response
        return res.status(200).json({
            success: true,
            message: "Codeforces account connected successfully!",
            codeforces: {
                handle: user.codeforces.handle,
                verified: user.codeforces.verified,
                verifiedAt: user.codeforces.verifiedAt
            }
        });

    } catch (error) {
        console.error(
            "Codeforces OAuth Callback Error:",
            error.response?.data || error.message
        );

        return res.status(500).json({
            success: false,
            message: "Codeforces authentication failed."
        });
    }
};



const getCodeforcesStatus = async (req, res) => {
    try {
        // 1. Get logged-in user's ID
        const userId = req.user.userId;

        // 2. Find user in MongoDB
        const user = await User.findById(userId)
            .select("codeforces");

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found."
            });
        }

        // 3. Check Codeforces connection
        const connected = Boolean(
            user.codeforces?.handle &&
            user.codeforces?.verified
        );

        // 4. Return connection status
        return res.status(200).json({
            success: true,
            connected,
            codeforces: {
                handle: user.codeforces?.handle || null,
                verified: user.codeforces?.verified || false,
                verifiedAt: user.codeforces?.verifiedAt || null
            }
        });

    } catch (error) {
        console.error("Codeforces Status Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch Codeforces connection status."
        });
    }
};


module.exports = {
    codeforcesOAuth,
    codeforcesOAuthCallback,
    getCodeforcesStatus
};