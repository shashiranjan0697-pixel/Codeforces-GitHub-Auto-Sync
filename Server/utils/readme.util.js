const METADATA_START = "<!-- CODEFORCES_SYNC_METADATA_START -->";
const METADATA_END = "<!-- CODEFORCES_SYNC_METADATA_END -->";

const extractReadmeMetadata = (readmeContent) => {
    if (!readmeContent) {
        return {
            languages: [],
            submissions: []
        };
    }

    try {
        const start = readmeContent.indexOf(METADATA_START);
        const end = readmeContent.indexOf(METADATA_END);

        if (start === -1 || end === -1) {
            return {
                languages: [],
                submissions: []
            };
        }

        const jsonStart = start + METADATA_START.length;

        const metadataString = readmeContent
            .substring(jsonStart, end)
            .trim();

        return JSON.parse(metadataString);

    } catch (error) {
        console.error("README Metadata Error:", error.message);

        return {
            languages: [],
            submissions: []
        };
    }
};


const generateProblemReadme = (problemDetails, metadata) => {

    const {
        problemId,
        problemName,
        rating,
        contestId,
        problemUrl
    } = problemDetails;

    const languageLinks = metadata.languages
        .map(language => `- [${language.name}](./solution.${language.extension})`)
        .join("\n");

    const submissionLinks = metadata.submissions
        .map(submission =>
            `- [Submission ${submission.submissionId}](${submission.url})`
        )
        .join("\n");

    const hiddenMetadata = JSON.stringify(metadata, null, 2);

    return `# ${problemId} - ${problemName}

| Detail | Information |
|---|---|
| Problem ID | ${problemId} |
| Rating | ${rating || "Unrated"} |
| Contest ID | ${contestId || "Not available"} |

## Problem Link

${problemUrl || "Not available"}

## Available Solutions

${languageLinks || "No solutions available."}

## Submissions

${submissionLinks || "No submission information available yet."}

${METADATA_START}
${hiddenMetadata}
${METADATA_END}
`;
};


module.exports = {
    extractReadmeMetadata,
    generateProblemReadme
};