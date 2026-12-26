require("dotenv").config();

const {
    getUserSubmissions
} = require("./services/codeforces.services");

const test = async () => {
    try {
        const handle = "shashiranjan1398";

        // Fetch accepted submissions
        const submissions = await getUserSubmissions(handle);

        console.log("Total accepted submissions:", submissions.length);

        if (submissions.length === 0) {
            console.log("No accepted submissions found.");
            return;
        }

        // Get the first accepted submission
        const submission = submissions[0];

        console.log("\n========== SUBMISSION DETAILS ==========");

        console.log("Submission ID:", submission.id);
        console.log("Contest ID:", submission.contestId);
        console.log("Problem:", submission.problem.name);
        console.log("Problem Index:", submission.problem.index);
        console.log("Rating:", submission.problem.rating);
        console.log("Language:", submission.programmingLanguage);
        console.log("Verdict:", submission.verdict);

        // Decode Base64 source code
        if (!submission.sourceBase64) {
            console.log("Source code not available.");
            return;
        }

        const sourceCode = Buffer.from(
            submission.sourceBase64,
            "base64"
        ).toString("utf-8");

        console.log("\n========== SOURCE CODE ==========\n");

        console.log(sourceCode);

        console.log("\n========== TEST COMPLETED ==========");

    } catch (error) {
        console.error("Test failed:", error.response?.data || error.message);
    }
};

test();