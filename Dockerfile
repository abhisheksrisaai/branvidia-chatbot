FROM node:26-alpine

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN node --version && npm --version && npm run build

ENV NODE_ENV=production
CMD ["sh", "-c", "npm run start -- -p ${PORT:-3000}"]
