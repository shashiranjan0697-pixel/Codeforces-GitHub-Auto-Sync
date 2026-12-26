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

        if (start === -1 || end === -1 || end < start) {
            return {
                languages: [],
                submissions: []
            };
        }

        const jsonStart = start + METADATA_START.length;

        const metadataString = readmeContent
            .substring(jsonStart, end)
            .trim();

        const metadata = JSON.parse(metadataString);

        return {
            languages: Array.isArray(metadata.languages)
                ? metadata.languages
                : [],

            submissions: Array.isArray(metadata.submissions)
                ? metadata.submissions
                : []
        };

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
        problemUrl,
        statement,
        samples
    } = problemDetails;

    // Generate language links
    const languageLinks = metadata.languages
        .map(language =>
            `- [${language.name}](./solution.${language.extension})`
        )
        .join("\n");

    // Generate submission links
    const submissionLinks = metadata.submissions
        .map(submission =>
            `- [Submission ${submission.submissionId}](${submission.url})`
        )
        .join("\n");

    // Generate sample test cases
    const sampleCases = Array.isArray(samples)
        ? samples.map((sample, index) => `
### Sample ${index + 1}

**Input:**

\`\`\`text
${sample.input}
\`\`\`

**Output:**

\`\`\`text
${sample.output}
\`\`\`
`).join("\n")
        : "";

    // Store metadata
    const hiddenMetadata = JSON.stringify(metadata, null, 2);

    console.log("Metadata Start:", METADATA_START);
    console.log("Metadata End:", METADATA_END);
    console.log("Generated Metadata:", hiddenMetadata);

    return `# ${problemId} - ${problemName}

| Detail | Information |
|---|---|
| Problem ID | ${problemId} |
| Rating | ${rating || "Unrated"} |
| Contest ID | ${contestId || "Not available"} |

## Problem Link

${problemUrl || "Not available"}

## Problem Statement

${statement || "Problem statement not available."}

## Sample Test Cases

${sampleCases || "Sample test cases not available."}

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