FROM node:26-alpine

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

RUN apk add --no-cache openssl libssl3

COPY prisma ./prisma
COPY prisma.config.ts ./
COPY assets ./assets
RUN npx prisma generate

COPY tsconfig.json nest-cli.json ./
COPY src ./src
COPY scripts ./scripts
COPY test ./test
COPY jest.config.js jest.integration.config.js ./

RUN npm run build

EXPOSE 3000

CMD ["npm", "run", "start:prod"]
