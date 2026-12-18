/* Blog posts: the Blog page and the home page "From the blog" both read this list.
   Newest first. To add this week's post, copy one { ... } block to the top of the list and change the words:
   - title: the post's name
   - date:  like 'Dec 2026'
   - cat:   the group shown on the card and in the filter buttons
   - img:   a picture in the images or img folder
   - text:  one short line about the post
   - link:  where "Keep reading" goes: a LinkedIn post, or a page you made from blog/post-template.html */
const POSTS = [
  { title: 'The Semantic Tree Method: learn anything trunk first', date: 'Dec 2026', cat: 'Learning',
    img: 'img/posts/semantic-tree-cover-600.webp', text: 'Trunk, then branches, then leaves. Four facts and a tree you can grow yourself.',
    link: 'blog/semantic-tree-method' },
  { title: 'The morning after a viral campaign', date: 'Dec 2026', cat: 'Supply chain',
    img: 'img/posts/viral-empty-shelves-cover-600.webp', text: 'Marketing gets the screenshot. Supply chain gets the phone call. Co-written with Fardin Raafi.',
    link: 'blog/viral-campaign-empty-shelves-supply-chain' },
  { title: 'How to change your Claude Code theme', date: 'Dec 2026', cat: 'AI & tools',
    img: 'img/posts/claude-code-theme-cover-600.webp', text: 'Three easy ways, with prompts to copy. No coding.',
    link: 'blog/claude-code-theme' },
  { title: 'n8n vs Hermes vs OpenClaw: which is best for beginners?', date: 'Dec 2026', cat: 'AI & tools',
    img: 'img/posts/n8n-hermes-openclaw-cover-600.webp', text: 'A conveyor belt, a trainee and a dispatcher: pick the one your job needs.',
    link: 'blog/n8n-hermes-openclaw' },
  { title: 'Import 101: the import process in Bangladesh, step by step', date: 'Dec 2026', cat: 'Supply chain',
    img: 'img/posts/import-101-cover-600.webp', text: 'LC or contract, a document checklist, customs, and how long each stage takes.',
    link: 'blog/import-101' },
  { title: 'Will vibe coding make you money?', date: 'Dec 2026', cat: 'AI & tools',
    img: 'img/posts/vibe-coding-money-cover-600.webp', text: 'Not the way you think. What you know × AI building = value.',
    link: 'blog/vibe-coding-money' },
  { title: 'Do you still need a portfolio in the AI era?', date: 'Dec 2026', cat: 'AI & tools',
    img: 'img/posts/portfolio-ai-cover2-600.webp', text: 'How I built mine with Claude Code: $15 and one week.',
    link: 'blog/portfolio-with-claude-code' },
  { title: 'Claude Design is coming', date: 'Nov 2026', cat: 'AI & tools',
    img: 'img/posts/post-claude-600.jpg', text: 'From a text tool to a full creative workspace.',
    link: 'https://www.linkedin.com/in/abdullah-al-fahad1/recent-activity/all/' },
  { title: 'Inside Mahtab Flexible Printing', date: 'Oct 2026', cat: 'Factory visit',
    img: 'images/thumbs/mahtab.jpg', text: 'A foil quality visit that became a process lesson.',
    link: 'https://www.linkedin.com/in/abdullah-al-fahad1/recent-activity/all/' },
  { title: 'Foil making, A to Z at KR Flexipack', date: 'Oct 2026', cat: 'Factory visit',
    img: 'images/thumbs/KR_Flexpack_factory_floor_process_flowchart.jpeg', text: 'What no classroom or ERP screen can replace.',
    link: 'https://www.linkedin.com/in/abdullah-al-fahad1/recent-activity/all/' },
];
