# MediCare API (Node.js + Express)
# Built and started by the docker-compose.yml in the repo root.
FROM node:22-alpine

WORKDIR /app
ENV NODE_ENV=production

# Install production dependencies first, so this layer is cached
# until package.json / package-lock.json change.
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY src ./src
COPY scripts ./scripts
COPY docker-entrypoint.sh ./
# Lab reports live here (a Docker volume in compose). Only the demo sample is baked in.
COPY uploads/reports/sample-lab-report.pdf ./uploads/reports/sample-lab-report.pdf
# Files may arrive owner-only (600) from the host: make the app readable for the
# non-root user below, the entrypoint executable, and the uploads folder writable.
RUN chmod -R a+rX src scripts uploads \
 && chmod 755 docker-entrypoint.sh \
 && chown -R node:node /app/uploads

# Don't run as root inside the container
USER node

EXPOSE 4000
HEALTHCHECK --interval=10s --timeout=3s --start-period=15s --retries=5 \
  CMD wget -qO- http://127.0.0.1:4000/api/health > /dev/null || exit 1

ENTRYPOINT ["./docker-entrypoint.sh"]
CMD ["node", "src/server.js"]
