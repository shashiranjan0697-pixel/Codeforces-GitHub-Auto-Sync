const mongoose = require("mongoose");

const verificationChallengeSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            unique: true
        },

        handle: {
            type: String,
            required: true
        },

        code: {
            type: String,
            required: true
        },

        expiresAt: {
            type: Date,
            required: true,
            expires: 0
        }
    },
    { timestamps: true }
);

const VerificationChallenge = mongoose.model(
    "VerificationChallenge",
    verificationChallengeSchema
);

module.exports = VerificationChallenge;