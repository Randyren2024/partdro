# Strapi 5 CMS for legacy_partdro (DroneWorld / Partdro).
# Build the admin panel, then run the server. Media is stored in Supabase
# Storage (not the container), so no uploads volume is required.
FROM node:22-bookworm-slim

WORKDIR /app

# Build tools for native deps (better-sqlite3 is unused in postgres mode, but
# some transitive deps compile). Remove in the final layer if desired.
RUN apt-get update && apt-get install -y --no-install-recommends \
      python3 make g++ ca-certificates \
    && rm -rf /var/lib/apt/lists/*

COPY package.json ./
RUN npm install

COPY . .

ENV NODE_ENV=production
RUN npm run build

EXPOSE 1337
CMD ["npm", "run", "start"]