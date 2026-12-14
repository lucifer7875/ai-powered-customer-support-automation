# Dev image for the React Router app (used by docker-compose.yml). Not a production build.
FROM node:24-slim

WORKDIR /app

# Work as the image's non-root "node" user from the start (no slow chown of node_modules later).
RUN chown node:node /app
USER node

# package-lock.json is not tracked (team choice), so plain install.
# --ignore-scripts skips "prepare" (husky needs the .git folder, which is not in the image).
COPY --chown=node:node package.json ./
RUN npm install --ignore-scripts

COPY --chown=node:node . .

EXPOSE 5173

CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0", "--port", "5173"]
