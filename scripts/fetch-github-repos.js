import { Octokit } from 'octokit';

async function fetchRepos(username) {
    const octokit = new Octokit();
    
    try {
        const response = await octokit.rest.repos.listForUser({
            username: username,
            sort: 'updated',
            per_page: 20,
            type: 'owner'
        });

        const repos = response.data
            .filter(repo => !repo.fork)
            .slice(0, 12)
            .map(repo => ({
                name: repo.name,
                description: repo.description || 'No description',
                language: repo.language || 'Unknown',
                stars: repo.stargazers_count,
                url: repo.html_url,
                topics: repo.topics || []
            }));

        console.log(`Found ${repos.length} repositories for ${username}:`);
        repos.forEach(repo => {
            console.log(`- ${repo.name} (${repo.language}) - ⭐ ${repo.stars}`);
        });

        return repos;
    } catch (error) {
        console.error('Error fetching repos:', error.message);
        throw error;
    }
}

// Run if called directly
if (process.argv[2]) {
    fetchRepos(process.argv[2])
        .then(repos => {
            console.log('\nJSON output:');
            console.log(JSON.stringify(repos, null, 2));
        })
        .catch(err => process.exit(1));
}

export { fetchRepos };
