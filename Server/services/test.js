const { getUserInfo } = require("./codeforces.services");

const test = async () => {
    try {
        const user = await getUserInfo("tourist");

        console.log("Codeforces User Found!");
        console.log("Handle:", user.handle);
        console.log("Rating:", user.rating);
        console.log("Rank:", user.rank);

    } catch (error) {
        console.log("Something went wrong:", error.message);
    }
};

// test();

module.exports = test;