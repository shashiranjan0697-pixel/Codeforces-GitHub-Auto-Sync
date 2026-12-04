const axios = require("axios");

const User = require("../model/user.model");
const { decryptToken } = require("../utils/tokenEncryption.util");
const { getLanguageExtension } = require("../utils/language.util");

const GITHUB_API = "https://api.github.com";

const ensureGitHubRepository = async (userId) => {

    // Find user in MongoDB
    const user = await User.findById(userId);

    if (!user) {
        throw new Error("User not found");
    }

    // Check encrypted GitHub token
    if (!user.githubAccessToken?.encryptedData) {
        throw new Error("GitHub access token not found");
    }

    // Decrypt GitHub access token
    const accessToken = decryptToken(user.githubAccessToken);

    const headers = {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28"
    };

    const repoName = "Codeforces-Solutions";

    let repository;

    try {

        // Check whether repository already exists
        const response = await axios.get(
            `${GITHUB_API}/repos/${user.username}/${repoName}`,
            { headers }
        );

        repository = response.data;

    } catch (error) {

        // Create repository only if it does not exist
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

    // Do not silently change an existing private repository
    if (repository.private) {
        throw new Error(
            "A private repository with this name already exists. Please make it public before continuing."
        );
    }

    // Save repository information in MongoDB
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




const uploadFileToGitHub = async (userId, filePath, fileContent) => {

    const user = await User.findById(userId);

    console.log("Upload User ID:", userId);

    console.log(
        "Repository configuration retrieved:",
        user?.githubRepository
    );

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

        // Check whether the file already exists
        const response = await axios.get(fileURL, {
            headers,
            params: { ref: branch }
        });

        sha = response.data.sha;

    } catch (error) {

        // 404 means this is a new file
        if (error.response?.status !== 404) {
            throw error;
        }
    }

    // Create or update the file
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



const uploadProblemSolution = async (userId, problemDetails, sourceCode) => {

        const {
            problemId,
            problemName,
            rating,
            language
        } = problemDetails;

    if (!problemId || !problemName || !sourceCode || !language) {
        throw new Error("Required problem or solution details are missing");
    }

    const extension = getLanguageExtension(language);

    // Create a safe folder name
    const safeProblemId = String(problemId)
        .replace(/[^a-zA-Z0-9_-]/g, "");

    const safeProblemName = problemName
        .replace(/[^a-zA-Z0-9]+/g, "-")
        .replace(/^-|-$/g, "");

    const safeRating = Number.isInteger(Number(rating)) && Number(rating) > 0
        ? String(rating)
        : "Unrated";

    if (!safeProblemId || !safeProblemName) {
        throw new Error("Invalid problem details");
    }

    const folderName = `${safeProblemId}-${safeProblemName}`;

    const filePath =
        `${safeRating}/${folderName}/solution.${extension}`;

    // Upload or update the solution on GitHub
    return await uploadFileToGitHub(
        userId,
        filePath,
        sourceCode
    );
};



module.exports = {
    ensureGitHubRepository,
    uploadFileToGitHub,
    uploadProblemSolution
};