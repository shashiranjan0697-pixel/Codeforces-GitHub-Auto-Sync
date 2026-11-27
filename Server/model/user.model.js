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
