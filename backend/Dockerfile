# ---- Build Stage ----
# Creates a build environment with all dependencies to compile TypeScript
FROM node:20-slim AS build

WORKDIR /usr/src/app

# Copy package files and install all dependencies (including devDependencies)
COPY package*.json ./
RUN npm install

# Copy the rest of the source code
COPY . .

# Compile TypeScript to JavaScript
RUN npm run build

# ---- Production Stage ----
# Creates the final, lightweight production image
FROM node:20-slim

WORKDIR /usr/src/app

# Copy package files and install only production dependencies
COPY package*.json ./
RUN npm install --production

# Copy the compiled code from the build stage
COPY --from=build /usr/src/app/dist ./dist

# Expose the port the app runs on
EXPOSE 3001

# Command to run the application
CMD [ "node", "dist/server.js" ]
