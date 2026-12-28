FROM docker.io/library/node:24-alpine@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f AS build
WORKDIR /build
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# Compressed once here: doing it for every request takes far more memory than serving the file.
RUN npm run build && gzip -9k dist/page/index.html

FROM docker.io/joseluisq/static-web-server:2@sha256:9816c7236b4ff2b591f0866870943efd56887803bf6fd4e7d7195790933b58d9
COPY serve/sws.toml /sws.toml
COPY --from=build /build/dist/page /public
USER 65532:65532
ENV SERVER_CONFIG_FILE=/sws.toml
EXPOSE 8080
