const mongoose = require("mongoose");


const userSchema = new mongoose.Schema({

    githubId: {
        type: String,
        required: true,
        unique: true
    },

    username: {
        type: String,
        required: true
    },

    avatar: {
        type: String
    },

    // Encrypted GitHub access token
    githubAccessToken: {
        encryptedData: {
            type: String,
            default: null
        },
        iv: {
            type: String,
            default: null
        },
        authTag: {
            type: String,
            default: null
        }
    },

    // GitHub repository configuration
    githubRepository: {
        repoId: {
            type: Number,
            default: null
        },

        name: {
            type: String,
            default: "Codeforces-Solutions"
        },

        fullName: {
            type: String,
            default: null
        },

        url: {
            type: String,
            default: null
        },

        defaultBranch: {
            type: String,
            default: "main"
        },

        created: {
            type: Boolean,
            default: false
        }
    },

    codeforces: {
        handle: {
            type: String,
            default: null
        },

        verified: {
            type: Boolean,
            default: false
        },

        verifiedAt: {
            type: Date,
            default: null
        }
    }

}, {
    timestamps: true
});

module.exports = mongoose.model("User", userSchema);
