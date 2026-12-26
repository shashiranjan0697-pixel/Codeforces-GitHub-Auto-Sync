require("dotenv").config();

const {
    getUserSubmissions
} = require("./services/codeforces.services");

const test = async () => {
    try {
        const handle = "shashiranjan1398";

        const submissions = await getUserSubmissions(handle);

        console.log("Total accepted submissions:", submissions.length);

        if (submissions.length === 0) {
            console.log("No accepted submissions found.");
            return;
        }

        // Find all accepted submissions for 4A - Watermelon
        const watermelonSubmissions = submissions.filter(
            submission =>
                submission.contestId === 4 &&
                submission.problem.index === "A"
        );

        console.log("\nWatermelon submissions:");

        watermelonSubmissions.forEach(submission => {
            console.log({
                id: submission.id,
                problem: submission.problem.name,
                language: submission.programmingLanguage,
                verdict: submission.verdict
            });
        });
    } catch (error) {
        console.error(
            "Test failed:",
            error.response?.data || error.message
        );
    }
};

test();