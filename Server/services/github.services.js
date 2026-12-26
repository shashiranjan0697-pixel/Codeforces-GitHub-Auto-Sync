const axios = require("axios");

const User = require("../model/user.model");
const { decryptToken } = require("../utils/tokenEncryption.util");
const { getLanguageExtension } = require("../utils/language.util");

const {
    extractReadmeMetadata,
    generateProblemReadme
} = require("../utils/readme.util");

const GITHUB_API = "https://api.github.com";


// ==========================================
// 1. Ensure GitHub Repository
// ==========================================

const ensureGitHubRepository = async (userId) => {

    const user = await User.findById(userId);

    if (!user) {
        throw new Error("User not found");
    }

    if (!user.githubAccessToken?.encryptedData) {
        throw new Error("GitHub access token not found");
    }

    const accessToken = decryptToken(user.githubAccessToken);

    const headers = {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28"
    };

    const repoName = "Codeforces-Solutions";

    let repository;

    try {

        const response = await axios.get(
            `${GITHUB_API}/repos/${user.username}/${repoName}`,
            { headers }
        );

        repository = response.data;

    } catch (error) {

        if (error.response?.status !== 404) {
            throw error;
        }

        const response = await axios.post(
            `${GITHUB_API}/user/repos`,
            {
                name: repoName,
                description: "Automatically synced Codeforces accepted solutions.",
                private: false,
                auto_init: true
            },
            { headers }
        );

        repository = response.data;
    }

    if (repository.private) {
        throw new Error(
            "A private repository with this name already exists. Please make it public before continuing."
        );
    }

    user.githubRepository = {
        repoId: repository.id,
        name: repository.name,
        fullName: repository.full_name,
        url: repository.html_url,
        defaultBranch: repository.default_branch,
        created: true
    };

    await user.save();

    console.log(
        "Repository configuration saved:",
        user.githubRepository
    );

    return {
        id: repository.id,
        name: repository.name,
        fullName: repository.full_name,
        url: repository.html_url,
        defaultBranch: repository.default_branch
    };
};


// ==========================================
// 2. Upload File To GitHub
// ==========================================

const uploadFileToGitHub = async (userId, filePath, fileContent) => {

    const user = await User.findById(userId);

    if (!user) {
        throw new Error("User not found");
    }

    if (!user.githubRepository?.created) {
        throw new Error("GitHub repository is not configured");
    }

    const accessToken = decryptToken(user.githubAccessToken);

    const headers = {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28"
    };

    const repoName = user.githubRepository.name;
    const owner = user.username;
    const branch = user.githubRepository.defaultBranch;

    const encodedPath = filePath
        .split("/")
        .map(part => encodeURIComponent(part))
        .join("/");

    const fileURL =
        `${GITHUB_API}/repos/${owner}/${repoName}/contents/${encodedPath}`;

    let sha = null;

    try {

        const response = await axios.get(fileURL, {
            headers,
            params: { ref: branch }
        });

        sha = response.data.sha;

    } catch (error) {

        if (error.response?.status !== 404) {
            throw error;
        }
    }

    const response = await axios.put(
        fileURL,
        {
            message: sha
                ? `Update ${filePath}`
                : `Add ${filePath}`,

            content: Buffer.from(fileContent).toString("base64"),

            branch,

            ...(sha && { sha })
        },
        { headers }
    );

    return {
        success: true,
        fileName: filePath,
        fileUrl: response.data.content.html_url,
        action: sha ? "updated" : "created"
    };
};


// ==========================================
// 3. Get Existing GitHub File Content
// ==========================================

const getGitHubFileContent = async (userId, filePath) => {

    const user = await User.findById(userId);

    if (!user) {
        throw new Error("User not found");
    }

    const accessToken = decryptToken(user.githubAccessToken);

    const headers = {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28"
    };

    const encodedPath = filePath
        .split("/")
        .map(part => encodeURIComponent(part))
        .join("/");

    const url =
        `${GITHUB_API}/repos/${user.username}/${user.githubRepository.name}/contents/${encodedPath}`;

    try {

        const response = await axios.get(url, {
            headers,
            params: {
                ref: user.githubRepository.defaultBranch
            }
        });

        return Buffer
            .from(response.data.content, "base64")
            .toString("utf-8");

    } catch (error) {

        if (error.response?.status === 404) {
            return null;
        }

        throw error;
    }
};


// ==========================================
// 4. Upload Codeforces Problem Solution
// ==========================================

const uploadProblemSolution = async (userId, problemDetails, sourceCode) => {

    const {
        problemId,
        problemName,
        rating,
        language,
        contestId,
        problemUrl,
        submissionId,
        submissionUrl,
        statement,
        samples
    } = problemDetails;

    if (
        !problemId ||
        !problemName ||
        typeof sourceCode !== "string" ||
        !sourceCode.trim() ||
        !language
    ) {
        throw new Error("Required problem or solution details are missing");
    }

    const extension = getLanguageExtension(language);

    const safeProblemId = String(problemId)
        .replace(/[^a-zA-Z0-9_-]/g, "");

    const safeProblemName = problemName
        .replace(/[^a-zA-Z0-9]+/g, "-")
        .replace(/^-|-$/g, "");

    const safeRating =
        Number.isInteger(Number(rating)) && Number(rating) > 0
            ? String(rating)
            : "Unrated";

    if (!safeProblemId || !safeProblemName) {
        throw new Error("Invalid problem details");
    }

    const folderName = `${safeProblemId}-${safeProblemName}`;

    const folderPath = `${safeRating}/${folderName}`;


    // 1. Upload or update solution

    const solutionResult = await uploadFileToGitHub(
        userId,
        `${folderPath}/solution.${extension}`,
        sourceCode
    );


    // 2. Read existing README

    const readmePath = `${folderPath}/README.md`;

    const existingReadme = await getGitHubFileContent(
        userId,
        readmePath
    );


    // 3. Extract existing metadata

    const metadata = extractReadmeMetadata(existingReadme);


    // 4. Add language without duplication

    const existingLanguageIndex = metadata.languages.findIndex(
        item => item.extension === extension
    );

    const languageInfo = {
        name: language,
        extension
    };

    if (existingLanguageIndex === -1) {
        metadata.languages.push(languageInfo);
    } else {
        metadata.languages[existingLanguageIndex] = languageInfo;
    }


    // 5. Preserve submission information

    if (submissionId && submissionUrl) {

        const existingSubmissionIndex = metadata.submissions.findIndex(
            item => String(item.submissionId) === String(submissionId)
        );

        const submissionInfo = {
            submissionId,
            url: submissionUrl
        };

        if (existingSubmissionIndex === -1) {
            metadata.submissions.push(submissionInfo);
        } else {
            metadata.submissions[existingSubmissionIndex] = submissionInfo;
        }
    }


    // 6. Generate updated README

    const readmeContent = generateProblemReadme(
        {
            problemId,
            problemName,
            rating,
            contestId,
            problemUrl,
            statement,
            samples
        },
        metadata
    );


    // 7. Upload or update README

    const readmeResult = await uploadFileToGitHub(
        userId,
        readmePath,
        readmeContent
    );


    return {
        success: true,
        solution: solutionResult,
        readme: readmeResult
    };
};


// ==========================================
// 5. Exports
// ==========================================

module.exports = {
    ensureGitHubRepository,
    uploadFileToGitHub,
    uploadProblemSolution
};