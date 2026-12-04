const crypto = require("crypto");

// Get encryption key from environment variables
const ENCRYPTION_KEY = Buffer.from(
    process.env.GITHUB_TOKEN_ENCRYPTION_KEY,
    "hex"
);

// Validate encryption key
if (ENCRYPTION_KEY.length !== 32) {
    throw new Error("Invalid GitHub token encryption key");
}


// Encrypt GitHub access token
const encryptToken = (token) => {

    // Generate a random 12-byte IV
    const iv = crypto.randomBytes(12);

    // Create encryption cipher
    const cipher = crypto.createCipheriv(
        "aes-256-gcm",
        ENCRYPTION_KEY,
        iv
    );

    // Encrypt token
    let encryptedData = cipher.update(token, "utf8", "hex");

    encryptedData += cipher.final("hex");

    // Get authentication tag
    const authTag = cipher.getAuthTag();

    return {
        encryptedData,
        iv: iv.toString("hex"),
        authTag: authTag.toString("hex")
    };
};


// Decrypt GitHub access token
const decryptToken = (encryptedToken) => {

    const decipher = crypto.createDecipheriv(
        "aes-256-gcm",
        ENCRYPTION_KEY,
        Buffer.from(encryptedToken.iv, "hex")
    );

    decipher.setAuthTag(
        Buffer.from(encryptedToken.authTag, "hex")
    );

    let decryptedData = decipher.update(
        encryptedToken.encryptedData,
        "hex",
        "utf8"
    );

    decryptedData += decipher.final("utf8");

    return decryptedData;
};


module.exports = {
    encryptToken,
    decryptToken
};