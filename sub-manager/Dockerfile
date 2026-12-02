FROM python:3.12-alpine

RUN apk add --no-cache curl

WORKDIR /app
COPY server.py /app/server.py
COPY sidebar-plugin.js /app/sidebar-plugin.js

EXPOSE 8319

CMD ["python3", "/app/server.py"]
