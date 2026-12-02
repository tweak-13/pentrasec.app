FROM node:22-bookworm-slim
ARG SUBFINDER_VERSION=2.17.0
ARG HTTPX_VERSION=1.13.0
ARG KATANA_VERSION=1.9.0
ARG NUCLEI_VERSION=3.11.1

RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl unzip nmap \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /opt/pentrasec
RUN set -eux; \
  install_tool() { name="$1"; version="$2"; archive="$3"; checksum_file="$4"; \
    curl -fsSLo "/tmp/$archive" "https://github.com/projectdiscovery/$name/releases/download/v$version/$archive"; \
    curl -fsSLo "/tmp/$checksum_file" "https://github.com/projectdiscovery/$name/releases/download/v$version/$checksum_file"; \
    expected="$(awk -v f="$archive" '$2==f || $2=="*"f {print $1; exit}' "/tmp/$checksum_file")"; \
    test -n "$expected"; echo "$expected  /tmp/$archive" | sha256sum -c -; \
    unzip -oq "/tmp/$archive" -d "/tmp/$name"; \
    install -m 0755 "/tmp/$name/$name" "/usr/local/bin/$name"; \
    rm -rf "/tmp/$archive" "/tmp/$checksum_file" "/tmp/$name"; \
  }; \
  install_tool subfinder "$SUBFINDER_VERSION" "subfinder_${SUBFINDER_VERSION}_linux_amd64.zip" "subfinder_${SUBFINDER_VERSION}_checksums.txt"; \
  install_tool httpx "$HTTPX_VERSION" "httpx_${HTTPX_VERSION}_linux_amd64.zip" "httpx_${HTTPX_VERSION}_checksums.txt"; \
  install_tool katana "$KATANA_VERSION" "katana_${KATANA_VERSION}_linux_amd64.zip" "katana-${KATANA_VERSION}-checksums.txt"; \
  install_tool nuclei "$NUCLEI_VERSION" "nuclei_${NUCLEI_VERSION}_linux_amd64.zip" "nuclei_${NUCLEI_VERSION}_checksums.txt"; \
  nmap --version | head -n 2; subfinder -version; httpx -version; katana -version; nuclei -version

COPY package.json worker.mjs ./
RUN npm install --omit=dev --ignore-scripts && npm cache clean --force \
 && groupadd --system scanner && useradd --system --gid scanner --home-dir /home/scanner scanner \
 && mkdir -p /tmp/pentrasec && chown -R scanner:scanner /opt/pentrasec /tmp/pentrasec /home/scanner
USER scanner
ENV NODE_ENV=production TMPDIR=/tmp/pentrasec
CMD ["node","worker.mjs"]
