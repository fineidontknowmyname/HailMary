FROM python:3.14-slim
WORKDIR /app
COPY apps/api/src/learning/evaluator.py /app/evaluator.py
USER 65532:65532
ENTRYPOINT ["python", "-I", "/app/evaluator.py"]
