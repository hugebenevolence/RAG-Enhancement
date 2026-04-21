FROM python:3.12-slim

WORKDIR /workspace

ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1

COPY pyproject.toml README.md /workspace/
COPY src /workspace/src
COPY apps/worker /workspace/apps/worker

RUN pip install --upgrade pip && pip install -e .

CMD ["python", "apps/worker/main.py"]
