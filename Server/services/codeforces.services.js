const axios = require("axios");

const BASE_URL = "https://codeforces.com/api";

const getUserInfo = async (handle) => {
    try {
        const response = await axios.get(`${BASE_URL}/user.info`, {
            params: {
                handles: handle
            }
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

module.exports = {
    getUserInfo
};