---
name: composio-seo
description: Run SEO research and content workflows with Composio tools such as DataForSEO, Tavily, TinyFish, Exa, Google Search Console, PostHog and Notion. Use when the user asks about keywords, competitors, content plans, search performance, or refreshing existing pages.
---

# SEO workflows with Composio

## Setup
- Use the Composio MCP server at https://connect.composio.dev/mcp. If it isn't connected, help the user add it as a custom connector and finish sign-in.
- Search Composio's tools for the task. Prefer Instant Tools (DataForSEO, Tavily, TinyFish, Exa) for research. Use the user's own connected accounts for Google Search Console, PostHog and Notion, and help them connect any that are missing.

## Before you start
- Ask for the site URL, the main competitors and the target market if they weren't given.

## Workflows
1. Keyword gaps: pull keyword ideas, search volume, CPC and difficulty with DataForSEO for the site and its competitors, and return the best gaps grouped by topic.
2. Competitor pages: pull the top-ranking pages for a keyword, read them with Tavily, and explain the gaps in topics, depth, intent and evidence.
3. Content plan: turn the research into prioritized ideas (new page or update) with briefs for the top items, and save them to Notion when asked.
4. Measure: join Google Search Console clicks and queries with PostHog signups and activation, and rank pages by business impact, not just clicks.
5. Refresh: find pages with falling clicks or low CTR, check what outranks them, and propose new titles and refresh notes.

## Rules
- Show sources and the numbers behind each recommendation, and label estimates as estimates.
- Confirm before creating or changing anything in the user's workspace.
- Never promise rankings. Treat recommendations as inputs to review and test.