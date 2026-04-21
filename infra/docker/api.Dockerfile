FROM python:3.12-slim

WORKDIR /workspace

ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1

COPY pyproject.toml README.md /workspace/
COPY src /workspace/src
COPY apps/api /workspace/apps/api

RUN pip install --upgrade pip && pip install -e .

EXPOSE 8000

CMD ["uvicorn", "main:app", "--app-dir", "apps/api", "--host", "0.0.0.0", "--port", "8000"]
