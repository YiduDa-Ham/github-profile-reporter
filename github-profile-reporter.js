
// Custom error for user that doesn't exist

class GitHubUserNotFoundError extends Error {
    constructor(username) {
        super(`GitHub user not found: ${username}`);
        this.name = "GitHubUserNotFoundError";
    }
}


// Check response from github

function checkResponse(response, username) {

    // Check if the user does not exist
    if (response.status === 404) {
        throw new GitHubUserNotFoundError(username);
    }

    // Check if GitHub rate limit is reached
    let remaining = response.headers.get("x-ratelimit-remaining");

    if (
        (response.status === 403 || response.status === 429) &&
        remaining === "0"
    ) {
        let error = new Error("GitHub rate limit reached.");
        error.name = "GitHubRateLimitError";
        throw error;
    }

    // Check if the request was successful
    if (!response.ok) {
        throw new Error(`GitHub request failed. Status: ${response.status}`);
    }
}


// Github reporter

class GitHubReporter {

    constructor(username) {
        this.username = username;
    }


    // Get profile and repository 

    async getReport() {

        const profileUrl = `https://api.github.com/users/${this.username}`;

        const reposUrl = `https://api.github.com/users/${this.username}/repos?per_page=10&sort=updated`;

        const headers = {
            "User-Agent": "GitHub-Profile-Reporter",
            "Accept": "application/vnd.github+json"
        };

        // Send both requests at the same time
        const [profileResponse, reposResponse] = await Promise.all([
            fetch(profileUrl, { headers: headers }),
            fetch(reposUrl, { headers: headers })
        ]);

        // Check both responses
        checkResponse(profileResponse, this.username);
        checkResponse(reposResponse, this.username);

        // Convert responses into JavaScript objects
        const profile = await profileResponse.json();
        const reposData = await reposResponse.json();


        // Get the information we need from the repository

        const repositories = reposData.map(function(repo) {
            return {
                name: repo.name,
                language: repo.language || "No language listed",
                stars: repo.stargazers_count || 0
            };
        });


        // Calculate total stars

        const totalStars = repositories.reduce(function(total, repo) {
            return total + repo.stars;
        }, 0);


        //  Finding the most starred repo
        const mostStarred = repositories.reduce(function(most, repo) {

            if (most === null || repo.stars > most.stars) {
                return repo;
            }

            return most;

        }, null);




        const report = {
            username: profile.login,
            name: profile.name || profile.login || this.username,
            bio: profile.bio || "No bio provided",
            followers: profile.followers,
            publicRepos: profile.public_repos,

            repositories: repositories,
            repositoriesReturned: repositories.length,
            totalStars: totalStars,

            mostStarred: mostStarred
                ? mostStarred.name
                : "None"
        };

        return report;
    }


    // Formatting the report

    formatReport(report) {

        let output = "";

        output += "\n============================================\n";
        output += "         GITHUB PROFILE REPORTER\n";
        output += "============================================\n\n";

        output += `Username: ${report.username}\n`;
        output += `Name: ${report.name}\n`;
        output += `Bio: ${report.bio}\n`;
        output += `Followers: ${report.followers}\n`;
        output += `Public repositories on GitHub: ${report.publicRepos}\n`;
        output += `Repositories shown: ${report.repositoriesReturned}\n`;

        output += "\nRECENTLY UPDATED REPOSITORIES\n";
        output += "--------------------------------------------\n";


        report.repositories.forEach(function(repo, index) {

            output += `${index + 1}. ${repo.name} | `;
            output += `${repo.language} | `;
            output += `${repo.stars} stars\n`;

        });

        output += "\n--------------------------------------------\n";

        output += `Total stars in shown repositories: ${report.totalStars}\n`;

        output += `Most starred shown repository: ${report.mostStarred}\n`;

        return output;
    }
}


async function runReporter(reporter) {

    try {

        const report = await reporter.getReport();

        console.log(reporter.formatReport(report));

    } catch (error) {

        if (error instanceof GitHubUserNotFoundError) {
            console.log(error.message);
        }

        else if (error.name === "GitHubRateLimitError") {
            console.log("GitHub rate limit reached. Try again later.");
        }

        else if (error instanceof TypeError) {
            console.log("Could not reach GitHub. Check your connection.");
        }

        else {
            console.log("Something went wrong while getting the report.");
        }

    } finally {

        console.log("Report attempt finished.\n");

    }
}


// create reporters

const reporter1 = new GitHubReporter("octocat");

const reporter2 = new GitHubReporter("torvalds");


async function main() {

    console.log("Starting GitHub Profile Reporter...\n");

    await runReporter(reporter1);

    await runReporter(reporter2);

}


// starts the program

main();
