# Grader sandbox image: entrant code (npm/go tests and builds) runs
# only inside this disposable container — never on the host that holds
# the arbiter key. Node 22 + Go + git, nothing else.
FROM golang:1.23-bookworm AS go
FROM node:22-bookworm-slim

COPY --from=go /usr/local/go /usr/local/go
ENV PATH="/usr/local/go/bin:$PATH" \
    GOPATH="/tmp/home/go" \
    GOCACHE="/tmp/home/.cache/go-build"

RUN apt-get update \
  && apt-get install -y --no-install-recommends git ca-certificates \
  && rm -rf /var/lib/apt/lists/*

# Unprivileged runtime user; the grader also caps/drop-caps at run time.
RUN useradd --create-home --uid 10001 grader
USER grader
WORKDIR /repo
