const getLanguageExtension = (language) => {
    if (!language || typeof language !== "string") {
        throw new Error("Programming language is required");
    }

    const lang = language.toLowerCase().trim();

    // C++
    if (
        lang.includes("c++") ||
        lang.includes("g++")
    ) {
        return "cpp";
    }

    // C
    if (
        lang === "c" ||
        lang.includes("gnu c") ||
        lang.includes("c11") ||
        lang.includes("c17")
    ) {
        return "c";
    }

    // Python / PyPy
    if (
        lang.includes("python") ||
        lang.includes("pypy")
    ) {
        return "py";
    }

    // Java
    if (lang.includes("java")) return "java";

    // JavaScript
    if (
        lang.includes("javascript") ||
        lang.includes("node.js")
    ) {
        return "js";
    }

    // Other languages
    if (lang.includes("typescript")) return "ts";
    if (lang.includes("c#")) return "cs";
    if (lang.includes("golang") || lang === "go") return "go";
    if (lang.includes("rust")) return "rs";
    if (lang.includes("kotlin")) return "kt";
    if (lang.includes("swift")) return "swift";
    if (lang.includes("php")) return "php";
    if (lang.includes("ruby")) return "rb";
    if (lang.includes("dart")) return "dart";
    if (lang.includes("scala")) return "scala";
    if (lang.includes("perl")) return "pl";
    if (lang.includes("haskell")) return "hs";
    if (lang.includes("ocaml")) return "ml";
    if (lang.includes("pascal")) return "pas";

    throw new Error(`Unsupported programming language: ${language}`);
};

module.exports = {
    getLanguageExtension
};