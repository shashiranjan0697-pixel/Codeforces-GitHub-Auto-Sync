const crypto = require("crypto");
require("dotenv").config();
const axios = require("axios");

const BASE_URL = "https://codeforces.com/api";

const getUserInfo = async (handle) => {
    try {
        const response = await axios.get(`${BASE_URL}/user.info`, {
            params: { handles: handle }
        });

        return response.data.result[0];

    } catch (error) {
        console.error(
            "Codeforces API Error:",
            error.response?.data || error.message
        );

        throw error;
    }
};


// Generate Codeforces API signature
const generateApiSignature = (method, params) => {
    const apiKey = process.env.CODEFORCES_API_KEY;
    const apiSecret = process.env.CODEFORCES_API_SECRET;

    if (!apiKey || !apiSecret) {
        throw new Error("Codeforces API credentials are missing");
    }

    const rand = crypto.randomBytes(3).toString("hex");

    const sortedParams = Object.keys(params)
        .sort()
        .map(key => `${key}=${params[key]}`)
        .join("&");

    const signatureString =
        `${rand}/${method}?${sortedParams}#${apiSecret}`;

    const hash = crypto
        .createHash("sha512")
        .update(signatureString)
        .digest("hex");

    return rand + hash;
};


// Fetch user submissions with source code
const getUserSubmissions = async (handle) => {
    try {
        const params = {
            apiKey: process.env.CODEFORCES_API_KEY,
            count: 100,
            from: 1,
            handle,
            includeSources: true,
            time: Math.floor(Date.now() / 1000)
        };

        const apiSig = generateApiSignature("user.status", params);

        const response = await axios.get(
            `${BASE_URL}/user.status`,
            {
                params: {
                    ...params,
                    apiSig
                }
            }
        );

        return response.data.result.filter(
            submission => submission.verdict === "OK"
        );

    } catch (error) {
        console.error(
            "Codeforces Submissions API Error:",
            error.response?.data || error.message
        );

        throw error;
    }
};


module.exports = {
    getUserInfo,
    getUserSubmissions
};